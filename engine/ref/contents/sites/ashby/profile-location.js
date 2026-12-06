// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getAshbyProfileLocation", () => getAshbyProfileLocation),
  parcelHelpers.export(exports, "getAshbyRegularLocation", () => getAshbyRegularLocation),
  parcelHelpers.export(
    exports,
    "isAshbyRegularLocationCompatible",
    () => isAshbyRegularLocationCompatible
  );
var _constants = require("~constants"),
  _data = require("~core/phone-country-code/data"),
  _match = require("~core/phone-country-code/match");
function readLocationField(profileData, fieldName) {
  let fieldValue = profileData?.location?.[fieldName] ?? profileData?.Location?.[fieldName] ?? profileData?.[fieldName];
  return "string" == typeof fieldValue ? fieldValue.trim() : ""
}
function normalizeText(text) {
  return text.replace(/\./g, "").replace(/\s+/g, " ").trim().toLowerCase()
}
let US_STATE_CODES = new Set("AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" ")),
  CA_PROVINCE_CODES = new Set("AB BC MB NB NL NS ON PE QC SK NT NU YT".split(" ")),
  GB_NATION_CODES = new Set(["ENG", "NIR", "SCT", "WLS"]),
  AU_STATE_NAMES = {
    ACT: "Australian Capital Territory",
    NSW: "New South Wales",
    NT: "Northern Territory",
    QLD: "Queensland",
    SA: "South Australia",
    TAS: "Tasmania",
    VIC: "Victoria",
    WA: "Western Australia"
  },
  AMBIGUOUS_REGION_CODES = new Set(["WA", "NT"]);
function parseCodePrefixedUsState(regionText) {
  if ("California" /*zh*/ === regionText) return _constants.STATE_MAP.CA;
  let prefixMatch = /^([a-z]{2})\s*[-\u2013\u2014]\s*(.*)$/i.exec(regionText);
  if (!prefixMatch) return;
  let stateCode = prefixMatch[1].toUpperCase(),
    stateName = _constants.STATE_MAP[stateCode],
    suffixName = prefixMatch[2].trim().replace(/\s+/g, " ").toLowerCase();
  return US_STATE_CODES.has(stateCode)
    ? stateName?.toLowerCase() === suffixName ? stateName : ""
    : Array.from(US_STATE_CODES)
      .some(usStateCode => _constants.STATE_MAP[usStateCode]?.toLowerCase() === suffixName)
      ? ""
      : undefined
}
function isUsRegionConflict(region, countryIso2) {
  let prefixedState = parseCodePrefixedUsState(region);
  return "United States" /*zh*/ === region || undefined !== prefixedState && (!prefixedState || "us" !== countryIso2)
}
function isUsRegionMarker(regionText) {
  return "United States" /*zh*/ === regionText || undefined !== parseCodePrefixedUsState(regionText)
}
function expandRegionName(region, countryIso2 = "") {
  if ("us" === countryIso2) {
    let prefixedState = parseCodePrefixedUsState(region);
    if (prefixedState) return prefixedState
  }
  let regionCode = region.replace(/\./g, "").trim().toUpperCase();
  if ("au" === countryIso2) return AU_STATE_NAMES[regionCode] ?? region;
  if (countryIso2) {
    let regionCodes = "us" === countryIso2
      ? US_STATE_CODES
      : "ca" === countryIso2 ? CA_PROVINCE_CODES : "gb" === countryIso2 ? GB_NATION_CODES : new Set;
    return regionCodes.has(regionCode) ? _constants.STATE_MAP[regionCode] ?? region : region
  }
  return _constants.STATE_MAP[regionCode] ?? region
}
function isSameRegion(regionA, regionB, countryIso2 = "") {
  return normalizeText(expandRegionName(regionA, countryIso2)) === normalizeText(expandRegionName(regionB, countryIso2))
}
function inferCountryFromRegion(region, countryIso2 = "") {
  let regionName = expandRegionName(region, countryIso2);
  if (Object.values(AU_STATE_NAMES)
    .some(auStateName => normalizeText(auStateName) === normalizeText(regionName))) return "au";
  let matchedCode = Object.entries(_constants.STATE_MAP).find(([code, name]) => !countryIso2 && normalizeText(regionName) === normalizeText(code) || normalizeText(regionName) === normalizeText(name))?.[0];
  return matchedCode
    ? US_STATE_CODES.has(matchedCode)
      ? "us"
      : CA_PROVINCE_CODES.has(matchedCode) ? "ca" : GB_NATION_CODES.has(matchedCode) ? "gb" : ""
    : ""
}
function resolveCountryIso2(countryText) {
  let trimmedCountry = countryText.trim();
  if ("United States" /*zh*/ === trimmedCountry) return "us";
  let countryWithoutDots = trimmedCountry.replace(/\./g, "");
  return "uk" === countryWithoutDots.toLowerCase()
    ? "gb"
    : /^[a-z]{2}$/i.test(countryWithoutDots)
      ? _data.getCountryByIso2(countryWithoutDots)?.iso2 ?? ""
      : (0, _match.resolveIso2FromCountryName)(trimmedCountry)
}
function getCountryName(iso2) {
  return _data.getCountryByIso2(iso2)?.name ?? ""
}
function isCountryLikeRegion(region) {
  return !!resolveCountryIso2(region)
    || ["england", "scotland", "wales", "northern ireland"].includes(normalizeText(expandRegionName(region)))
}
function getAshbyProfileLocation(profile, locationTypes) {
  let candidates = [
      { data: profile?.profileData, source: "profileData.location" },
      { data: profile?.profile_data, source: "profile_data.location" }
    ],
    locationTypeSet = new Set(locationTypes),
    targetLevel = locationTypeSet.has("City") ? "City" : locationTypeSet.has("Region") ? "Region" : "Country",
    conflictResult = source => ({ status: "conflict", value: "", source: source }),
    insufficientResult = (source, value) => ({ status: "insufficient", value: value, source: source }),
    readyOrInsufficientResult = (source, value) => {
      let valueParts = value.split(",").map(part => part.trim()).filter(Boolean);
      return 1 === valueParts.length && (resolveCountryIso2(value) || "remote" === normalizeText(value))
        ? insufficientResult(source, "")
        : valueParts.length < 2
          || 2 === valueParts.length && resolveCountryIso2(valueParts[1]) && inferCountryFromRegion(valueParts[1])
          ? insufficientResult(source, value)
          : { status: "ready", value: value, source: source }
    };
  for (let{ data: data, source: source }of candidates) {
    let country = readLocationField(data, "country"),
      isChineseUsCountry = "United States" /*zh*/ === country,
      countryIso2 = country ? resolveCountryIso2(country) : "";
    if (country && !countryIso2) return conflictResult(source);
    let countryName = countryIso2 ? getCountryName(countryIso2) : "";
    if ("Country" === targetLevel) {
      if (country) return { status: "ready", value: countryName, source: source };
      continue
    }
    let state = readLocationField(data, "state");
    if (state.includes(",")) {
      let stateParts = state.split(",").map(part => part.trim()).filter(Boolean),
        stateSuffixIso2 = 2 === stateParts.length ? resolveCountryIso2(stateParts[1]) : "";
      if (!stateSuffixIso2 || countryIso2 && countryIso2 !== stateSuffixIso2) return conflictResult(source);
      state = stateParts[0],
        isChineseUsCountry ||= "United States" /*zh*/ === stateParts[1],
        country = countryName = getCountryName(countryIso2 = stateSuffixIso2)
    }
    let city = "City" === targetLevel ? readLocationField(data, "city") : "",
      cityParts = city.split(",").map(part => part.trim()).filter(Boolean),
      cityTail = cityParts.length >= 3 || 2 === cityParts.length && undefined !== parseCodePrefixedUsState(state)
        ? cityParts[cityParts.length - 1]
        : "",
      cityTailIso2 = cityTail && !inferCountryFromRegion(cityTail) ? resolveCountryIso2(cityTail) : "",
      effectiveIso2 = countryIso2 || cityTailIso2;
    if (isUsRegionConflict(state, effectiveIso2)) return conflictResult(source);
    if (!effectiveIso2 && AMBIGUOUS_REGION_CODES.has(state.replace(/\./g, "").trim().toUpperCase())) {
      let partialValue = "Region" === targetLevel
        ? state
        : city ? normalizeText(cityParts[cityParts.length - 1]) === normalizeText(state) ? city : `${city}, ${state}` : "";
      return insufficientResult(source, partialValue)
    }
    let stateCountryIso2 = state ? inferCountryFromRegion(state, effectiveIso2) : "";
    if ((isChineseUsCountry ||= "United States" /*zh*/ === cityTail) && resolveCountryIso2(state) && "us" !== stateCountryIso2
      || stateCountryIso2 && effectiveIso2 && stateCountryIso2 !== effectiveIso2) return conflictResult(source);
    if ("Region" === targetLevel) {
      if (state) {
        let regionName = expandRegionName(state, countryIso2);
        if (!country && isCountryLikeRegion(regionName)) return insufficientResult(source, state);
        if (country && resolveCountryIso2(regionName) && !stateCountryIso2) return conflictResult(source);
        return {
          status: "ready",
          value: [regionName, countryName].filter(Boolean).join(", "),
          source: source
        }
      }
      if (country && locationTypeSet.has("Country")) return { status: "ready", value: countryName, source: source };
      continue
    }
    if (!city) continue;
    let remainingParts = [...cityParts];
    if (isUsRegionMarker(remainingParts[0] ?? "")
      || isChineseUsCountry && 1 === remainingParts.length && resolveCountryIso2(remainingParts[0])) return conflictResult(source);
    if (1 === remainingParts.length && !state && !country) return readyOrInsufficientResult(source, city);
    if (remainingParts.length > 1) {
      let lastPart = remainingParts[remainingParts.length - 1];
      if (!state && !country && AMBIGUOUS_REGION_CODES.has(lastPart.replace(/\./g, "").trim().toUpperCase())) return insufficientResult(source, city);
      let lastPartIso2 = resolveCountryIso2(lastPart),
        expandedLastPart = expandRegionName(lastPart, countryIso2),
        isLastPartRegion = normalizeText(expandedLastPart) !== normalizeText(lastPart)
          || Object.values(_constants.STATE_MAP)
            .some(stateName => normalizeText(stateName) === normalizeText(lastPart)),
        lastPartMatchesState = !!(state && isSameRegion(lastPart, state, countryIso2)),
        lastPartMatchesCountry = !!(countryIso2 && lastPartIso2 === countryIso2);
      if (lastPartIso2 && isLastPartRegion && !lastPartMatchesState && !lastPartMatchesCountry) {
        let lastPartRegionCountry = inferCountryFromRegion(lastPart, countryIso2);
        if (countryIso2 && lastPartRegionCountry && countryIso2 !== lastPartRegionCountry) return conflictResult(source);
        if (!countryIso2 && !state) return insufficientResult(source, city)
      }
      if (lastPartIso2 && (!isLastPartRegion || lastPartMatchesCountry && !lastPartMatchesState)) {
        if (countryIso2 && countryIso2 !== lastPartIso2
          || (remainingParts.pop(),
            !remainingParts.length
              || remainingParts.length > 1 && state && !isSameRegion(remainingParts[remainingParts.length - 1], state, lastPartIso2))) return conflictResult(source);
        let regionPart = remainingParts.length > 1 ? remainingParts.pop() : "";
        if (isUsRegionConflict(regionPart, lastPartIso2) || remainingParts.some(isUsRegionMarker)) return conflictResult(source);
        let regionPartCountry = regionPart ? inferCountryFromRegion(regionPart, lastPartIso2) : "";
        if (isChineseUsCountry && resolveCountryIso2(regionPart) && "us" !== regionPartCountry
          || regionPartCountry && regionPartCountry !== lastPartIso2) return conflictResult(source);
        return readyOrInsufficientResult(
          source,
          [
              remainingParts.join(", "),
              state ? expandRegionName(state, lastPartIso2) : expandRegionName(regionPart, lastPartIso2),
              countryName || getCountryName(lastPartIso2)
            ].filter(Boolean)
            .join(", ")
        )
      }
      if (isUsRegionConflict(lastPart, countryIso2) || state && !isSameRegion(lastPart, state, countryIso2)) return conflictResult(source);
      let lastRegionCountry = inferCountryFromRegion(lastPart, countryIso2);
      if (lastRegionCountry && countryIso2 && lastRegionCountry !== countryIso2
        || (remainingParts.pop(), remainingParts.some(isUsRegionMarker))) return conflictResult(source);
      return readyOrInsufficientResult(
        source,
        [
            remainingParts.join(", "),
            state ? expandRegionName(state, countryIso2) : expandRegionName(lastPart, countryIso2),
            countryName
          ].filter(Boolean)
          .join(", ")
      )
    }
    return readyOrInsufficientResult(
      source,
      [city, state ? expandRegionName(state, countryIso2) : "", countryName].filter(Boolean).join(", ")
    )
  }
  return { status: "missing", value: "", source: "" }
}
function extractCountryFromLocation(location) {
  let parts = location.split(",").map(part => part.trim());
  if (parts.some(part => !part || "remote" === normalizeText(part))) return "";
  if (resolveCountryIso2(location)) return location;
  let lastPart = parts.pop(),
    countryIso2 = resolveCountryIso2(lastPart);
  if (!countryIso2
    || inferCountryFromRegion(lastPart)
    || inferCountryFromRegion(lastPart, "au")
    || undefined !== parseCodePrefixedUsState(lastPart)) return "";
  let hasConflict = parts.some(part => {
    if (isUsRegionConflict(part, countryIso2)) return true;
    let regionCountry = inferCountryFromRegion(part, countryIso2) || inferCountryFromRegion(part) || inferCountryFromRegion(part, "au"),
      partCountry = regionCountry || resolveCountryIso2(part);
    return partCountry && partCountry !== countryIso2
  });
  return hasConflict ? "" : getCountryName(countryIso2)
}
function getAshbyRegularLocation(location, locationTypes) {
  let locationTypeSet = new Set(locationTypes);
  if (locationTypeSet.has("City")) return getAshbyProfileLocation({ profileData: { location: { city: location } } }, locationTypes);
  if (locationTypeSet.has("Region")) {
    let parts = location.split(",").map(part => part.trim()).filter(Boolean);
    if (1 === parts.length
      && locationTypeSet.has("Country")
      && resolveCountryIso2(parts[0])
      && !inferCountryFromRegion(parts[0]))
      return {
        status: "ready",
        value: getCountryName(resolveCountryIso2(parts[0])),
        source: "regular"
      };
    if (parts.length > 2
      || !parts.length
      || 1 === parts.length && (!inferCountryFromRegion(parts[0]) || isCountryLikeRegion(parts[0]))) {
      let isCountryOnly = 1 === parts.length && resolveCountryIso2(location) && !inferCountryFromRegion(location);
      return {
        status: "insufficient",
        value: isCountryOnly || "remote" === normalizeText(location) ? "" : location.trim(),
        source: "regular"
      }
    }
    return getAshbyProfileLocation(
      { profileData: { location: { state: parts[0], country: parts[1] } } },
      locationTypes
    )
  }
  let country = location.includes(",") ? extractCountryFromLocation(location) : location;
  return location.includes(",") && !country
    ? { status: "conflict", value: "", source: "profileData.location" }
    : getAshbyProfileLocation({ profileData: { location: { country: country } } }, locationTypes)
}
function parseRegularLocation(location, level) {
  let parts = location.split(",").map(part => part.trim()).filter(Boolean);
  if ("Country" === level) return {
    country: resolveCountryIso2(location),
    regions: [],
    city: "",
    structured: !!resolveCountryIso2(location)
  };
  let city = "City" === level ? parts.shift() ?? "" : "",
    lastPart = parts[parts.length - 1] ?? "",
    lastPartIso2 = resolveCountryIso2(lastPart),
    isLastPartRegion = !!inferCountryFromRegion(lastPart);
  if ("City" === level && 1 === parts.length && lastPartIso2 && isLastPartRegion
    || "Region" === level && 1 === parts.length && isCountryLikeRegion(lastPart))
    return { city: city, regions: [], country: "", structured: false };
  let hasCountry = !!lastPartIso2 && (!isLastPartRegion || parts.length > 1),
    country = hasCountry ? lastPartIso2 : "";
  return hasCountry && parts.pop(),
    {
      city: city,
      regions: parts,
      country: country,
      structured: "City" === level ? !!city && !resolveCountryIso2(city) && "remote" !== normalizeText(city) : parts.length > 0
    }
}
function isAshbyRegularLocationCompatible(expectedValue, actualValue, locationTypes) {
  let locationTypeSet = new Set(locationTypes),
    level = locationTypeSet.has("City") ? "City" : locationTypeSet.has("Region") ? "Region" : "Country",
    expectedLocation = parseRegularLocation(expectedValue, level),
    actualLocation = parseRegularLocation(actualValue, level);
  if (!expectedLocation.structured
    || !actualLocation.structured
    || isUsRegionMarker(expectedLocation.city)
    || isUsRegionMarker(actualLocation.city)
    || expectedLocation.regions.some(region => isUsRegionConflict(region, expectedLocation.country))
    || actualLocation.regions.some(region => isUsRegionConflict(region, actualLocation.country)))
    return false;
  let compactText = text => normalizeText(text).replace(/[^\p{L}\p{N}]+/gu, "");
  return !("City" === level && compactText(expectedLocation.city) !== compactText(actualLocation.city)
    || actualLocation.country
      && actualLocation.regions.some(region => inferCountryFromRegion(region, actualLocation.country)
        && inferCountryFromRegion(region, actualLocation.country) !== actualLocation.country)
    || expectedLocation.country && !actualLocation.country
    || expectedLocation.country && actualLocation.country && expectedLocation.country !== actualLocation.country
    || expectedLocation.regions.some(expectedRegion => !actualLocation.regions.some(actualRegion => isSameRegion(expectedRegion, actualRegion, expectedLocation.country || actualLocation.country))))
}

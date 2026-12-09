import dayjs from "dayjs";
import { STATE_MAP } from "../../constants/general";
import { COUNTRY_OPTIONS } from "../../constants/country";
import { ADDRESS_KEYS, LOCATION_KEYS } from "../../constants/sites/kula";
import { UK_NATION_CODES, CANADIAN_PROVINCE_CODES } from "../../constants/sites/shared";
function formatAddress(address) {
  if (!address || typeof address !== "string") return;
  const parts = address.split(",").map(part => part.trim()).filter(Boolean);
  const nonNumericParts = parts.filter(part => !/\d/.test(part));
  if (nonNumericParts.length === 0) {
    const cleanedAddress = address.replace(/\d+/g, "").replace(/[, ]+/g, " ").trim();
    return cleanedAddress || address.trim();
  }
  let stateIndex = -1;
  for (let i = 0; i < nonNumericParts.length; i++) {
    const candidate = nonNumericParts[i].toUpperCase().trim();
    if (STATE_MAP[candidate]) {
      stateIndex = i;
      break;
    }
  }
  if (stateIndex === -1) return nonNumericParts.join(", ") || address.trim();
  const stateCode = nonNumericParts[stateIndex].toUpperCase().trim();
  const stateName = STATE_MAP[stateCode] || nonNumericParts[stateIndex];
  const city = nonNumericParts[stateIndex - 1] || "";
  const nextPart = nonNumericParts[stateIndex + 1];
  let country = nextPart && !STATE_MAP[nextPart.toUpperCase().trim()] ? nextPart : undefined;
  if (!country) country = CANADIAN_PROVINCE_CODES.has(stateCode) ? "Canada" : UK_NATION_CODES.has(stateCode) ? "United Kingdom" : "United States";
  const formattedAddress = [city, stateName, country].filter(Boolean).join(", ");
  return formattedAddress || address.trim();
}
function formatLocation(location) {
  if (!location || typeof location !== "string") return location;
  const parts = location.split(",").map(part => part.trim()).filter(Boolean);
  if (parts.length === 0) return location;
  const lastPart = parts[parts.length - 1].toLowerCase().replace(/\./g, "");
  const secondLastPart = parts[parts.length - 2]?.toUpperCase() || "";
  const isCanadianProvince = CANADIAN_PROVINCE_CODES.has(secondLastPart) || Object.entries(STATE_MAP).some(([code, stateName]) => CANADIAN_PROVINCE_CODES.has(code) && stateName.toUpperCase() === secondLastPart);
  const countryCode = /^(us|usa|united states|united states of america)$/.test(lastPart) ? "us" : /^(can|canada)$/.test(lastPart) || lastPart === "ca" && isCanadianProvince ? "ca" : /^(uk|gb|gbr|united kingdom|great britain)$/.test(lastPart) ? "uk" : "";
  const isKnownCountry = COUNTRY_OPTIONS.some(countryOption => countryOption.label.toLowerCase() === lastPart);
  const hasCountry = isKnownCountry || !!countryCode;
  const formattedParts = parts.map((part, index) => {
    if (hasCountry && index === parts.length - 1) return countryCode === "ca" && /^(ca|can)$/.test(lastPart) ? "Canada" : part;
    const upperPart = part.toUpperCase();
    return !STATE_MAP[upperPart] || hasCountry && !countryCode || countryCode === "ca" && !CANADIAN_PROVINCE_CODES.has(upperPart) || countryCode === "uk" && !UK_NATION_CODES.has(upperPart) || countryCode === "us" && (CANADIAN_PROVINCE_CODES.has(upperPart) || UK_NATION_CODES.has(upperPart)) ? part : STATE_MAP[upperPart];
  });
  return formattedParts.join(", ");
}
function isMonthYearDate(value) {
  return typeof value === "string" && /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+\d{4}$/i.test(value.trim());
}
function hasValue(record, key) {
  if (!(key in record)) return false;
  const value = record[key];
  return value != null && !(typeof value === "string" && value.trim() === "");
}
function formatMonthYear(value) {
  if (typeof value !== "string" || value.trim() === "") return;
  if (isMonthYearDate(value)) return value.trim();
  const isoMatch = value.trim().match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3] ?? 1);
    const date = new Date(0);
    date.setUTCFullYear(year, month - 1, day);
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return;
  }
  const parsedDate = dayjs(value.trim());
  return parsedDate.isValid() ? parsedDate.format("MMM YYYY") : undefined;
}
function copyFieldAliases(record, aliasPairs) {
  const result = {
    ...record
  };
  for (const [sourceKey, targetKey] of aliasPairs) {
    if (hasValue(result, targetKey) || !hasValue(result, sourceKey)) continue;
    const value = /date/i.test(targetKey) ? formatMonthYear(result[sourceKey]) : result[sourceKey];
    if (value !== undefined) result[targetKey] = value;
  }
  return result;
}
function fillCurrentEndDate(experience) {
  if (experience?.isCurrent !== true) return experience;
  const endDate = experience["End Date"];
  return isMonthYearDate(endDate) ? experience : {
    ...experience,
    "End Date": dayjs().format("MMM YYYY")
  };
}
export function formatAnswer(answer) {
  if (answer?.regular) {
    for (const key of ADDRESS_KEYS) if (key in answer.regular) {
      const formattedAddress = formatAddress(answer.regular[key]);
      if (formattedAddress) answer.regular[key] = formattedAddress;
    }
    for (const key of LOCATION_KEYS) if (key in answer.regular) {
      const formattedLocation = formatLocation(answer.regular[key]);
      if (formattedLocation) answer.regular[key] = formattedLocation;
    }
  }
  if (answer?.education && Array.isArray(answer.education)) answer.education = answer.education.map(education => {
    if (!education || typeof education !== "object") return education;
    const mappedEducation = copyFieldAliases(education, [["School", "Institution"], ["Study", "Discipline"], ["Start", "Start Date"], ["End", "End Date"]]);
    return copyFieldAliases(mappedEducation, [["Raw Degree", "rawDegree"], ["Degree", "rawDegree"], ["Raw Major", "rawMajor"], ["Discipline", "rawMajor"], ["Major", "rawMajor"]]);
  });
  if (answer?.workExperience && Array.isArray(answer.workExperience)) answer.workExperience = answer.workExperience.map(experience => {
    if (!experience || typeof experience !== "object") return experience;
    const mappedExperience = copyFieldAliases(experience, [["Start", "Start Date"], ["End", "End Date"], ["jobDescriptions", "Summary"]]);
    const normalizedExperience = fillCurrentEndDate(copyFieldAliases(mappedExperience, [["Company", "rawCompany"]]));
    return "Location" in normalizedExperience ? {
      ...normalizedExperience,
      Location: formatLocation(normalizedExperience.Location)
    } : normalizedExperience;
  });
  return answer;
}

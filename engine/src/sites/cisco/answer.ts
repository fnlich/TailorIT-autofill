import { resolvePhoneCountryCodeAnswer, toNationalPhoneValue } from "../../core/phone-country-code/index";
function normalizeCountry(value) {
  if (typeof value !== "string") return "";
  const normalized = value.trim().toLowerCase();
  return normalized ? normalized === "canada" ? "Canada" : normalized === "united states" || normalized === "united states of america" || normalized === "us" || normalized === "u.s." || normalized === "usa" ? "United States" : "" : "";
}
function toCountryRegionName(country) {
  return country === "United States" ? "United States of America" : country;
}
function toCountryPhoneCode(country) {
  return country === "United States" ? "United States" : country === "Canada" ? "Canada" : "";
}
function getFirstValue(value) {
  if (value != null) {
    if (Array.isArray(value)) {
      for (const item of value) {
        const found = getFirstValue(item);
        if (found !== undefined) return found;
      }
      return;
    }
    if (typeof value !== "string" || value.trim() !== "") return value;
  }
}
function getFirstAnswer(source, keys) {
  for (const key of keys) {
    const value = getFirstValue(source?.[key]);
    if (value !== undefined) return value;
  }
}
function setIfMissing(target, targetKey, aliasKeys) {
  if (!target || getFirstAnswer(target, [targetKey]) != null) return;
  const value = getFirstAnswer(target, aliasKeys);
  if (value != null) target[targetKey] = value;
}
function isTruthyAnswer(value) {
  if (value === true || value === 1) return true;
  const normalized = String(value ?? "").trim().toLowerCase();
  return normalized === "true" || normalized === "yes" || normalized === "1" || normalized === "current";
}
function formatSkills(skills) {
  return Array.isArray(skills) ? skills.map(skill => String(getFirstValue(skill) ?? "").trim()).filter(Boolean).join(", ") : typeof skills === "string" ? skills.split(/\r?\n|,/).map(skill => skill.trim()).filter(Boolean).join(", ") : "";
}
export function formatAnswer(answer) {
  const country = normalizeCountry(answer.country) || normalizeCountry(answer.regular ? getFirstAnswer(answer.regular, ["Country", "Country or Region", "country", "countryOrRegion"]) : "");
  if (country) answer.country = country;
  if (answer.regular) {
    setIfMissing(answer.regular, "Legal Given Name(s)", ["First Name", "Legal Given Name", "Given Name", "First", "firstName"]);
    setIfMissing(answer.regular, "Legal Family Name", ["Last Name", "Legal Family Name", "Family Name", "Surname", "lastName"]);
    setIfMissing(answer.regular, "Postal District or City", ["City", "Current City", "Location", "City / Location"]);
    const preferredName = getFirstAnswer(answer.regular, ["Preferred Name", "preferredName"]);
    if (preferredName != null && getFirstAnswer(answer.regular, ["I have a preferred name"]) == null) answer.regular["I have a preferred name"] = "Yes";
    const phoneCountryCode = resolvePhoneCountryCodeAnswer(answer);
    for (const key of Object.keys(answer.regular)) {
      const rawValue = answer.regular[key];
      const value = getFirstValue(rawValue);
      const normalizedKey = key.trim().toLowerCase();
      if (normalizedKey === "country phone code") {
        if (value === undefined && country) {
          answer.regular[key] = toCountryPhoneCode(country);
          continue;
        }
        const phoneCodeCountry = normalizeCountry(typeof value === "string" ? value : "");
        if (phoneCodeCountry) answer.regular[key] = toCountryPhoneCode(phoneCodeCountry);
        continue;
      }
      if (normalizedKey === "country or region" || normalizedKey === "country" || normalizedKey === "countryorregion") {
        if (country) {
          answer.regular[key] = toCountryRegionName(country);
          continue;
        }
        const regionCountry = normalizeCountry(typeof value === "string" ? value : "");
        if (regionCountry) answer.regular[key] = toCountryRegionName(regionCountry);
        continue;
      }
      if (typeof value === "string" && /phone/i.test(key) && normalizedKey !== "country phone code") answer.regular[key] = toNationalPhoneValue(value, phoneCountryCode);
    }
    if (country) {
      answer.regular["Country or Region"] = toCountryRegionName(country);
      if (getFirstValue(answer.regular["Country Phone Code"]) === undefined) answer.regular["Country Phone Code"] = toCountryPhoneCode(country);
      if (Object.prototype.hasOwnProperty.call(answer.regular, "Country")) answer.regular.Country = toCountryRegionName(country);
    }
    const skills = formatSkills(getFirstAnswer(answer.regular, ["Skills", "skills", "Separate each skill with a comma."])) || formatSkills(answer.skills);
    if (skills) {
      answer.regular.Skills = skills;
      answer.regular["Separate each skill with a comma."] = skills;
    }
  }
  if (Array.isArray(answer.education)) for (const education of answer.education) if (education) {
    setIfMissing(education, "School or University", ["School", "School Name", "University", "University Name", "Institution", "College"]);
    setIfMissing(education, "Highest Degree Obtained or Pursuing", ["Degree", "Education Level", "Highest Degree", "Degree Type"]);
    setIfMissing(education, "From", ["Start", "Start Date", "start", "startDate", "From Date"]);
    setIfMissing(education, "To", ["End", "End Date", "end", "endDate", "To Date"]);
  }
  if (Array.isArray(answer.workExperience)) {
    for (const experience of answer.workExperience) if (experience) {
      setIfMissing(experience, "Company", ["Employer", "Company Name"]);
      setIfMissing(experience, "Job Title", ["Title", "Position"]);
      setIfMissing(experience, "From", ["Start", "Start Date", "start", "startDate", "From Date"]);
      setIfMissing(experience, "Role Description", ["Description", "Job Description", "description", "jobDescriptions", "Job Descriptions"]);
      if (getFirstAnswer(experience, ["To"]) == null) {
        const endDate = getFirstAnswer(experience, ["End", "End Date", "end", "endDate", "To Date"]);
        if (endDate != null) experience.To = endDate;else if (isTruthyAnswer(experience.isCurrent) || isTruthyAnswer(experience["Is Current"]) || isTruthyAnswer(experience.current) || isTruthyAnswer(experience.Current) || isTruthyAnswer(experience["I currently work here"]) || isTruthyAnswer(experience.currentlyWorkHere)) experience.To = "current";
      }
      if (getFirstAnswer(experience, ["I currently work here"]) == null) if (String(experience.To ?? "").trim().toLowerCase() === "current") experience["I currently work here"] = "Yes";else if (isTruthyAnswer(experience.isCurrent) || isTruthyAnswer(experience["Is Current"]) || isTruthyAnswer(experience.current) || isTruthyAnswer(experience.Current) || isTruthyAnswer(experience.currentlyWorkHere)) experience["I currently work here"] = "Yes";else if (getFirstAnswer(experience, ["To"]) != null) experience["I currently work here"] = "No";
    }
  }
  return answer;
}

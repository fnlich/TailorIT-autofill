var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _phoneCountryCode = require("~core/phone-country-code");
function normalizeCountry(value) {
  if ("string" != typeof value) return "";
  let normalized = value.trim().toLowerCase();
  return normalized
    ? "canada" === normalized
      ? "Canada"
      : "united states" === normalized
        || "united states of america" === normalized
        || "us" === normalized
        || "u.s." === normalized
        || "usa" === normalized
        ? "United States"
        : ""
    : ""
}
function toCountryRegionName(country) {
  return "United States" === country ? "United States of America" : country
}
function toCountryPhoneCode(country) {
  return "United States" === country ? "United States" : "Canada" === country ? "Canada" : ""
}
function getFirstValue(value) {
  if (null != value) {
    if (Array.isArray(value)) {
      for (let item of value) {
        let found = getFirstValue(item);
        if (undefined !== found) return found
      }
      return
    }
    if ("string" != typeof value || "" !== value.trim()) return value
  }
}
function getFirstAnswer(source, keys) {
  for (let key of keys) {
    let value = getFirstValue(source?.[key]);
    if (undefined !== value) return value
  }
}
function setIfMissing(target, targetKey, aliasKeys) {
  if (!target || null != getFirstAnswer(target, [targetKey])) return;
  let value = getFirstAnswer(target, aliasKeys);
  null != value && (target[targetKey] = value)
}
function isTruthyAnswer(value) {
  if (true === value || 1 === value) return true;
  let normalized = String(value ?? "").trim().toLowerCase();
  return "true" === normalized || "yes" === normalized || "1" === normalized || "current" === normalized
}
function formatSkills(skills) {
  return Array.isArray(skills)
    ? skills.map(skill => String(getFirstValue(skill) ?? "").trim()).filter(Boolean).join(", ")
    : "string" == typeof skills ? skills.split(/\r?\n|,/).map(skill => skill.trim()).filter(Boolean).join(", ") : ""
}
function formatAnswer(answer) {
  let country = normalizeCountry(answer.country)
    || normalizeCountry(answer.regular ? getFirstAnswer(answer.regular, ["Country", "Country or Region", "country", "countryOrRegion"]) : "");
  if (country && (answer.country = country), answer.regular) {
    setIfMissing(
      answer.regular,
      "Legal Given Name(s)",
      ["First Name", "Legal Given Name", "Given Name", "First", "firstName"]
    ),
      setIfMissing(
        answer.regular,
        "Legal Family Name",
        ["Last Name", "Legal Family Name", "Family Name", "Surname", "lastName"]
      ),
      setIfMissing(
        answer.regular,
        "Postal District or City",
        ["City", "Current City", "Location", "City / Location"]
      );
    let preferredName = getFirstAnswer(answer.regular, ["Preferred Name", "preferredName"]);
    null != preferredName
      && null == getFirstAnswer(answer.regular, ["I have a preferred name"])
      && (answer.regular["I have a preferred name"] = "Yes");
    let phoneCountryCode = (0, _phoneCountryCode.resolvePhoneCountryCodeAnswer)(answer);
    for (let key of Object.keys(answer.regular)) {
      let rawValue = answer.regular[key],
        value = getFirstValue(rawValue),
        normalizedKey = key.trim().toLowerCase();
      if ("country phone code" === normalizedKey) {
        if (undefined === value && country) {
          answer.regular[key] = toCountryPhoneCode(country);
          continue
        }
        let phoneCodeCountry = normalizeCountry("string" == typeof value ? value : "");
        phoneCodeCountry && (answer.regular[key] = toCountryPhoneCode(phoneCodeCountry));
        continue
      }
      if ("country or region" === normalizedKey || "country" === normalizedKey || "countryorregion" === normalizedKey) {
        if (country) {
          answer.regular[key] = toCountryRegionName(country);
          continue
        }
        let regionCountry = normalizeCountry("string" == typeof value ? value : "");
        regionCountry && (answer.regular[key] = toCountryRegionName(regionCountry));
        continue
      }
      "string" == typeof value
        && /phone/i.test(key)
        && "country phone code" !== normalizedKey
        && (answer.regular[key] = (0, _phoneCountryCode.toNationalPhoneValue)(value, phoneCountryCode))
    }
    country
      && (answer.regular["Country or Region"] = toCountryRegionName(country),
        undefined === getFirstValue(answer.regular["Country Phone Code"])
          && (answer.regular["Country Phone Code"] = toCountryPhoneCode(country)),
        Object.prototype.hasOwnProperty.call(answer.regular, "Country")
          && (answer.regular.Country = toCountryRegionName(country)));
    let skills = formatSkills(getFirstAnswer(answer.regular, ["Skills", "skills", "Separate each skill with a comma."]))
      || formatSkills(answer.skills);
    skills && (answer.regular.Skills = skills,
      answer.regular["Separate each skill with a comma."] = skills)
  }
  if (Array.isArray(answer.education))
    for (let education of answer.education)
      education
        && (setIfMissing(
          education,
          "School or University",
          ["School", "School Name", "University", "University Name", "Institution", "College"]
        ),
          setIfMissing(
            education,
            "Highest Degree Obtained or Pursuing",
            ["Degree", "Education Level", "Highest Degree", "Degree Type"]
          ),
          setIfMissing(education, "From", ["Start", "Start Date", "start", "startDate", "From Date"]),
          setIfMissing(education, "To", ["End", "End Date", "end", "endDate", "To Date"]));
  if (Array.isArray(answer.workExperience)) {
    for (let experience of answer.workExperience)
      if (experience) {
        if (setIfMissing(experience, "Company", ["Employer", "Company Name"]),
          setIfMissing(experience, "Job Title", ["Title", "Position"]),
          setIfMissing(experience, "From", ["Start", "Start Date", "start", "startDate", "From Date"]),
          setIfMissing(
            experience,
            "Role Description",
            ["Description", "Job Description", "description", "jobDescriptions", "Job Descriptions"]
          ),
          null == getFirstAnswer(experience, ["To"])) {
          let endDate = getFirstAnswer(experience, ["End", "End Date", "end", "endDate", "To Date"]);
          null != endDate
            ? experience.To = endDate
            : (isTruthyAnswer(experience.isCurrent)
                || isTruthyAnswer(experience["Is Current"])
                || isTruthyAnswer(experience.current)
                || isTruthyAnswer(experience.Current)
                || isTruthyAnswer(experience["I currently work here"])
                || isTruthyAnswer(experience.currentlyWorkHere))
              && (experience.To = "current")
        }
        null == getFirstAnswer(experience, ["I currently work here"])
          && ("current" === String(experience.To ?? "").trim().toLowerCase()
            ? experience["I currently work here"] = "Yes"
            : isTruthyAnswer(experience.isCurrent)
              || isTruthyAnswer(experience["Is Current"])
              || isTruthyAnswer(experience.current)
              || isTruthyAnswer(experience.Current)
              || isTruthyAnswer(experience.currentlyWorkHere)
              ? experience["I currently work here"] = "Yes"
              : null != getFirstAnswer(experience, ["To"]) && (experience["I currently work here"] = "No"))
      }
  }
  return answer
}

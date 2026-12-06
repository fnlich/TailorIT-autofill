var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getZohoSkillValues", () => getZohoSkillValues),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs);
function parseSkillList(skillsValue) {
  let rawSkills = "string" == typeof skillsValue ? skillsValue.split(/[,;\n]/) : Array.isArray(skillsValue) ? skillsValue : [],
    seenSkills = new Set;
  return rawSkills.flatMap(skill => {
    if ("string" != typeof skill) return [];
    let skillName = skill.replace(/\s+/g, " ").trim(),
      skillKey = skillName.toLowerCase();
    return !skillName || seenSkills.has(skillKey) ? [] : (seenSkills.add(skillKey), [skillName])
  })
}
function normalizeSkillLabel(label) {
  let normalizedLabel = label
    .trim()
    .replace(/^norm\|\|/i, "")
    .replace(/[\s*:\uff1a]+$/, "")  // \uff1a = full-width :
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  return ["skills", "skill set", "skillset"].includes(normalizedLabel) ? "skills" : normalizedLabel
}
function getZohoSkillValues(answer, fieldLabel) {
  let skills = parseSkillList(answer.skills);
  if (skills.length) return skills;
  let matchedSkillLists = Object
    .entries(answer.regular || {})
    .filter(([key]) => normalizeSkillLabel(key) === normalizeSkillLabel(fieldLabel))
    .map(([, value]) => parseSkillList(value));
  if (!matchedSkillLists.length) return [];
  let toSkillsKey = skillList => JSON.stringify(skillList.map(skill => skill.toLowerCase()));
  return matchedSkillLists.every(skillList => toSkillsKey(skillList) === toSkillsKey(matchedSkillLists[0]))
    ? matchedSkillLists[0]
    : []
}
function formatAnswer(answer, countryValue) {
  if (answer.regular) {
    let country = "string" == typeof countryValue ? countryValue.trim() : "";
    Object.keys(answer.regular)
      .forEach(key => {
        country && isCountryLabel(key) && (answer.regular[key] = country);
        let value = answer.regular[key];
        if (/^(?:(?:current|expected|excepted|desired)\s+)?salary\s*\*?$/i.test(key.trim()) && "string" == typeof value) {
          let salaryMatch = value.trim().match(/^(?:[$\u20ac\u00a3]\s*)?([+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)$/);
          salaryMatch && (answer.regular[key] = salaryMatch[1].replace(/,/g, ""))
        }
      })
  }
  if (answer.workExperience && answer.workExperience.length > 0)
    for (let experience of answer.workExperience)
      experience?.Start
        && (experience["Start date"] = (0, _dayjsDefault.default)(experience.Start).format("MM/YYYY"),
          experience.From = experience["Start date"]),
        experience?.End
          && (experience["End date"] = (0, _dayjsDefault.default)(experience.End).format("MM/YYYY"),
            experience.To = experience["End date"]),
        experience && "isCurrent" in experience && (experience["I currently work here"] = experience.isCurrent);
  if (answer.education && answer.education.length > 0)
    for (let education of answer.education)
      education?.Start
        && (education["Start date"] = (0, _dayjsDefault.default)(education.Start).format("MM/YYYY"),
          education.From = education["Start date"]),
        education?.End
          && (education["End date"] = (0, _dayjsDefault.default)(education.End).format("MM/YYYY"),
            education.To = education["End date"]),
        education?.Study && (education["Field of Study"] = education.Study);
  return answer
}
function isCountryLabel(label) {
  let normalizedLabel = label.toLowerCase().replace(/\*/g, "").replace(/\s+/g, " ").trim();
  return ["country", "pays", "country of residence", "address country"].includes(normalizedLabel)
}

import dayjs from "dayjs";
function parseSkillList(skillsValue) {
  const rawSkills = typeof skillsValue === "string" ? skillsValue.split(/[,;\n]/) : Array.isArray(skillsValue) ? skillsValue : [];
  const seenSkills = new Set();
  return rawSkills.flatMap(skill => {
    if (typeof skill !== "string") return [];
    const skillName = skill.replace(/\s+/g, " ").trim();
    const skillKey = skillName.toLowerCase();
    return !skillName || seenSkills.has(skillKey) ? [] : (seenSkills.add(skillKey), [skillName]);
  });
}
function normalizeSkillLabel(label) {
  const normalizedLabel = label.trim().replace(/^norm\|\|/i, "").replace(/[\s*:\uff1a]+$/, "") // \uff1a = full-width :
  .replace(/\s+/g, " ").trim().toLowerCase();
  return ["skills", "skill set", "skillset"].includes(normalizedLabel) ? "skills" : normalizedLabel;
}
export function getZohoSkillValues(answer, fieldLabel) {
  const skills = parseSkillList(answer.skills);
  if (skills.length) return skills;
  const matchedSkillLists = Object.entries(answer.regular || {}).filter(([key]) => normalizeSkillLabel(key) === normalizeSkillLabel(fieldLabel)).map(([, value]) => parseSkillList(value));
  if (!matchedSkillLists.length) return [];
  const toSkillsKey = skillList => JSON.stringify(skillList.map(skill => skill.toLowerCase()));
  return matchedSkillLists.every(skillList => toSkillsKey(skillList) === toSkillsKey(matchedSkillLists[0])) ? matchedSkillLists[0] : [];
}
export function formatAnswer(answer, countryValue) {
  if (answer.regular) {
    const country = typeof countryValue === "string" ? countryValue.trim() : "";
    Object.keys(answer.regular).forEach(key => {
      if (country && isCountryLabel(key)) answer.regular[key] = country;
      const value = answer.regular[key];
      if (/^(?:(?:current|expected|excepted|desired)\s+)?salary\s*\*?$/i.test(key.trim()) && typeof value === "string") {
        const salaryMatch = value.trim().match(/^(?:[$\u20ac\u00a3]\s*)?([+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)$/);
        if (salaryMatch) answer.regular[key] = salaryMatch[1].replace(/,/g, "");
      }
    });
  }
  if (answer.workExperience && answer.workExperience.length > 0) for (const experience of answer.workExperience) {
    if (experience?.Start) {
      experience["Start date"] = dayjs(experience.Start).format("MM/YYYY");
      experience.From = experience["Start date"];
    }
    if (experience?.End) {
      experience["End date"] = dayjs(experience.End).format("MM/YYYY");
      experience.To = experience["End date"];
    }
    if (experience && "isCurrent" in experience) experience["I currently work here"] = experience.isCurrent;
  }
  if (answer.education && answer.education.length > 0) for (const education of answer.education) {
    if (education?.Start) {
      education["Start date"] = dayjs(education.Start).format("MM/YYYY");
      education.From = education["Start date"];
    }
    if (education?.End) {
      education["End date"] = dayjs(education.End).format("MM/YYYY");
      education.To = education["End date"];
    }
    if (education?.Study) education["Field of Study"] = education.Study;
  }
  return answer;
}
function isCountryLabel(label) {
  const normalizedLabel = label.toLowerCase().replace(/\*/g, "").replace(/\s+/g, " ").trim();
  return ["country", "pays", "country of residence", "address country"].includes(normalizedLabel);
}

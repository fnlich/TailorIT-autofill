import { resolvePhoneFieldValue } from "../../core/phone-country-code/index";
export function formatAnswer(answer) {
  const applyKeyAliases = (entries, keyAliases) => Array.isArray(entries) ? entries.map(entry => {
    if (!entry || typeof entry !== "object") return entry;
    const aliasedEntry = {
      ...entry
    };
    for (const [sourceKey, targetKey] of Object.entries(keyAliases)) if (aliasedEntry[targetKey] === undefined && aliasedEntry[sourceKey] !== undefined) aliasedEntry[targetKey] = aliasedEntry[sourceKey];
    return aliasedEntry;
  }) : [];
  const toSkillList = skillsValue => Array.isArray(skillsValue) ? skillsValue.flatMap(item => String(item ?? "").split(/[,\n]/)).map(skill => skill.trim()).filter(Boolean) : typeof skillsValue === "string" ? skillsValue.split(/[,\n]/).map(part => part.trim()).filter(Boolean) : [];
  answer.skills = toSkillList(answer.skills);
  answer.education = applyKeyAliases(answer.education, {
    Study: "Field of Study"
  });
  if (answer.regular) {
    const skillsKey = Object.keys(answer.regular).find(regularKey => regularKey.toLowerCase() === "skills");
    if (skillsKey) {
      const mergedSkills = [...answer.skills, ...toSkillList(answer.regular[skillsKey])];
      answer.skills = Array.from(new Set(mergedSkills));
    }
  }
  if (answer.regular) {
    const phoneKeys = Object.keys(answer.regular).filter(key => {
      const lowerKey = key.toLowerCase();
      return (lowerKey.includes("phone") || lowerKey.includes("mobile")) && !lowerKey.includes("country code") && !lowerKey.includes("dial code");
    });
    phoneKeys.forEach(phoneKey => {
      const phoneValue = answer.regular[phoneKey];
      if (typeof phoneValue === "string" && phoneValue.trim().startsWith("+")) answer.regular[phoneKey] = resolvePhoneFieldValue(phoneValue);
    });
  }
  return answer;
}

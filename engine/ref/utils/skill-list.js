var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getSkillKey", () => getSkillKey),
  parcelHelpers.export(exports, "extractSkillList", () => extractSkillList),
  parcelHelpers.export(exports, "withStructuredSkillList", () => withStructuredSkillList);
let getSkillKey = skillName => skillName.trim().toLowerCase(),
  dedupeSkills = (skills, seenSkillKeys = new Set) => {
    if (!Array.isArray(skills)) return [];
    let uniqueSkills = [];
    for (let skill of skills) {
      if ("string" != typeof skill) continue;
      let trimmedSkill = skill.trim(),
        skillKey = getSkillKey(trimmedSkill);
      !skillKey || seenSkillKeys.has(skillKey) || (seenSkillKeys.add(skillKey), uniqueSkills.push(trimmedSkill))
    }
    return uniqueSkills
  },
  normalizeSkillList = skillList => {
    if (!Array.isArray(skillList)) return [];
    let seenSkillKeys = new Set;
    return skillList.flatMap(skillGroup => {
      if (!skillGroup || "object" != typeof skillGroup) return [];
      let category = "string" == typeof skillGroup.category && skillGroup.category.length > 0 ? skillGroup.category : "DEFAULT",
        groupSkills = dedupeSkills(skillGroup.skills, seenSkillKeys);
      return 0 === groupSkills.length ? [] : [{ category: category, skills: groupSkills }]
    })
  },
  normalizeLegacySkills = skills => {
    if (Array.isArray(skills)) return dedupeSkills(skills);
    if (!skills || "object" != typeof skills) return [];
    let seenSkillKeys = new Set;
    return Object.values(skills).flatMap(categorySkills => dedupeSkills(categorySkills, seenSkillKeys))
  },
  extractSkillList = profile => {
    let skillGroups = normalizeSkillList(profile?.skillList);
    return skillGroups.length > 0 || Array.isArray(profile?.skillList)
      ? skillGroups.flatMap(skillGroup => skillGroup.skills)
      : normalizeLegacySkills(profile?.skills)
  },
  toStructuredSkillList = skills => {
    if (Array.isArray(skills)) {
      let defaultSkills = dedupeSkills(skills);
      return defaultSkills.length > 0 ? [{ category: "DEFAULT", skills: defaultSkills }] : []
    }
    if (!skills || "object" != typeof skills) return [];
    let seenSkillKeys = new Set;
    return Object.entries(skills)
      .flatMap(([category, categorySkills]) => {
        let uniqueSkills = dedupeSkills(categorySkills, seenSkillKeys);
        return uniqueSkills.length > 0 ? [{ category: category, skills: uniqueSkills }] : []
      })
  },
  withStructuredSkillList = (profile, skills) => {
    let profileWithoutSkills = { ...profile };
    return delete profileWithoutSkills.skills,
      { ...profileWithoutSkills, skillList: toStructuredSkillList(skills) }
  }

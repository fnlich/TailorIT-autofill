export const getSkillKey = skillName => skillName.trim().toLowerCase();
const dedupeSkills = (skills, seenSkillKeys = new Set()) => {
  if (!Array.isArray(skills)) return [];
  const uniqueSkills = [];
  for (const skill of skills) {
    if (typeof skill !== "string") continue;
    const trimmedSkill = skill.trim();
    const skillKey = getSkillKey(trimmedSkill);
    if (!(!skillKey || seenSkillKeys.has(skillKey))) {
      seenSkillKeys.add(skillKey);
      uniqueSkills.push(trimmedSkill);
    }
  }
  return uniqueSkills;
};
const normalizeSkillList = skillList => {
  if (!Array.isArray(skillList)) return [];
  const seenSkillKeys = new Set();
  return skillList.flatMap(skillGroup => {
    if (!skillGroup || typeof skillGroup !== "object") return [];
    const category = typeof skillGroup.category === "string" && skillGroup.category.length > 0 ? skillGroup.category : "DEFAULT";
    const groupSkills = dedupeSkills(skillGroup.skills, seenSkillKeys);
    return groupSkills.length === 0 ? [] : [{
      category,
      skills: groupSkills
    }];
  });
};
const normalizeLegacySkills = skills => {
  if (Array.isArray(skills)) return dedupeSkills(skills);
  if (!skills || typeof skills !== "object") return [];
  const seenSkillKeys = new Set();
  return Object.values(skills).flatMap(categorySkills => dedupeSkills(categorySkills, seenSkillKeys));
};
export const extractSkillList = profile => {
  const skillGroups = normalizeSkillList(profile?.skillList);
  return skillGroups.length > 0 || Array.isArray(profile?.skillList) ? skillGroups.flatMap(skillGroup => skillGroup.skills) : normalizeLegacySkills(profile?.skills);
};
const toStructuredSkillList = skills => {
  if (Array.isArray(skills)) {
    const defaultSkills = dedupeSkills(skills);
    return defaultSkills.length > 0 ? [{
      category: "DEFAULT",
      skills: defaultSkills
    }] : [];
  }
  if (!skills || typeof skills !== "object") return [];
  const seenSkillKeys = new Set();
  return Object.entries(skills).flatMap(([category, categorySkills]) => {
    const uniqueSkills = dedupeSkills(categorySkills, seenSkillKeys);
    return uniqueSkills.length > 0 ? [{
      category,
      skills: uniqueSkills
    }] : [];
  });
};
export const withStructuredSkillList = (profile, skills) => {
  const profileWithoutSkills = {
    ...profile
  };
  delete profileWithoutSkills.skills;
  return {
    ...profileWithoutSkills,
    skillList: toStructuredSkillList(skills)
  };
};

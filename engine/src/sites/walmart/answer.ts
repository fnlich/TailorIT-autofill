import { FIELD_TYPE } from "../../constants/core-enums";
function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}
function normalizeLowerText(value) {
  return normalizeText(value).toLowerCase();
}
function isEmptyValue(value) {
  return Array.isArray(value) ? value.every(isEmptyValue) : value == null || normalizeText(value) === "";
}
function firstNonEmptyText(value) {
  const candidate = Array.isArray(value) ? value.find(item => !isEmptyValue(item)) : value;
  return isEmptyValue(candidate) ? null : normalizeText(candidate);
}
function pickFirstNonEmpty(...values) {
  for (const value of values) {
    const text = firstNonEmptyText(value);
    if (text) return text;
  }
  return null;
}
function getProfileUrls(profile) {
  const personalInfo = profile?.personalInfo ?? {};
  return {
    linkedin: pickFirstNonEmpty(personalInfo.linkedin_link, personalInfo.linkedin, personalInfo.linkedinUrl, profile?.linkedinUrl),
    github: pickFirstNonEmpty(personalInfo.github_link, personalInfo.github_url, personalInfo.githubUrl, profile?.githubUrl),
    website: pickFirstNonEmpty(personalInfo.personal_site_link, personalInfo.personal_site, personalInfo.personalSite, personalInfo.websiteUrl, profile?.personalSite, profile?.websiteUrl)
  };
}
function resolveUrlFallback(label, profile) {
  const normalizedLabel = normalizeLowerText(label);
  const profileUrls = getProfileUrls(profile);
  const isLinkedin = /linked\s*in/.test(normalizedLabel);
  const isGithub = /git\s*hub/.test(normalizedLabel);
  const isPortfolio = /portfolio/.test(normalizedLabel);
  const isWebsite = /website|personal\s+site/.test(normalizedLabel);
  return !isLinkedin || isGithub || isPortfolio ? !isGithub || isLinkedin || isPortfolio ? isLinkedin || isGithub || isPortfolio ? profileUrls.linkedin || profileUrls.github || profileUrls.website : isWebsite ? profileUrls.website : null : profileUrls.github : profileUrls.linkedin;
}
function isMiddleInitialLabel(label) {
  return /\bmiddle\s+initial\b/i.test(label);
}
function toMiddleInitial(value) {
  const text = firstNonEmptyText(value);
  return text ? text.charAt(0).toUpperCase() : null;
}
export function applyWalmartUrlFallbacks(answers, rules, profile) {
  const regularAnswers = {
    ...(answers.regular || {})
  };
  for (const rule of rules) {
    if (rule.type !== FIELD_TYPE.TEXT) continue;
    if (isMiddleInitialLabel(rule.label)) {
      const middleInitial = toMiddleInitial(regularAnswers[rule.label]);
      if (middleInitial) regularAnswers[rule.label] = middleInitial;
      continue;
    }
    if (!isEmptyValue(regularAnswers[rule.label])) continue;
    const fallbackUrl = resolveUrlFallback(rule.label, profile);
    if (fallbackUrl) regularAnswers[rule.label] = fallbackUrl;
  }
  return {
    ...answers,
    regular: regularAnswers
  };
}

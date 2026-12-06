var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "applyWalmartUrlFallbacks", () => applyWalmartUrlFallbacks);
var _enums = require("~core/enums");
function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim()
}
function normalizeLowerText(value) {
  return normalizeText(value).toLowerCase()
}
function isEmptyValue(value) {
  return Array.isArray(value) ? value.every(isEmptyValue) : null == value || "" === normalizeText(value)
}
function firstNonEmptyText(value) {
  let candidate = Array.isArray(value) ? value.find(item => !isEmptyValue(item)) : value;
  return isEmptyValue(candidate) ? null : normalizeText(candidate)
}
function pickFirstNonEmpty(...values) {
  for (let value of values) {
    let text = firstNonEmptyText(value);
    if (text) return text
  }
  return null
}
function getProfileUrls(profile) {
  let personalInfo = profile?.personalInfo ?? {};
  return {
    linkedin: pickFirstNonEmpty(
      personalInfo.linkedin_link,
      personalInfo.linkedin,
      personalInfo.linkedinUrl,
      profile?.linkedinUrl
    ),
    github: pickFirstNonEmpty(
      personalInfo.github_link,
      personalInfo.github_url,
      personalInfo.githubUrl,
      profile?.githubUrl
    ),
    website: pickFirstNonEmpty(
      personalInfo.personal_site_link,
      personalInfo.personal_site,
      personalInfo.personalSite,
      personalInfo.websiteUrl,
      profile?.personalSite,
      profile?.websiteUrl
    )
  }
}
function resolveUrlFallback(label, profile) {
  let normalizedLabel = normalizeLowerText(label),
    profileUrls = getProfileUrls(profile),
    isLinkedin = /linked\s*in/.test(normalizedLabel),
    isGithub = /git\s*hub/.test(normalizedLabel),
    isPortfolio = /portfolio/.test(normalizedLabel),
    isWebsite = /website|personal\s+site/.test(normalizedLabel);
  return !isLinkedin || isGithub || isPortfolio
    ? !isGithub || isLinkedin || isPortfolio
      ? isLinkedin || isGithub || isPortfolio
        ? profileUrls.linkedin || profileUrls.github || profileUrls.website
        : isWebsite ? profileUrls.website : null
      : profileUrls.github
    : profileUrls.linkedin
}
function isMiddleInitialLabel(label) {
  return /\bmiddle\s+initial\b/i.test(label)
}
function toMiddleInitial(value) {
  let text = firstNonEmptyText(value);
  return text ? text.charAt(0).toUpperCase() : null
}
function applyWalmartUrlFallbacks(answers, rules, profile) {
  let regularAnswers = { ...answers.regular || {} };
  for (let rule of rules) {
    if (rule.type !== _enums.FIELD_TYPE.TEXT) continue;
    if (isMiddleInitialLabel(rule.label)) {
      let middleInitial = toMiddleInitial(regularAnswers[rule.label]);
      middleInitial && (regularAnswers[rule.label] = middleInitial);
      continue
    }
    if (!isEmptyValue(regularAnswers[rule.label])) continue;
    let fallbackUrl = resolveUrlFallback(rule.label, profile);
    fallbackUrl && (regularAnswers[rule.label] = fallbackUrl)
  }
  return { ...answers, regular: regularAnswers }
}

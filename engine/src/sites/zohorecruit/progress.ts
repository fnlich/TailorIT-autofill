export function shouldMarkZohoSectionFilled(sectionValues, sectionRules) {
  return Array.isArray(sectionValues) && sectionValues.length > 0 && Array.isArray(sectionRules) && sectionRules.some(rule => Array.isArray(rule?.children) && rule.children.length > 0);
}

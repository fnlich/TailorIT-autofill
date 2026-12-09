import { normalizeIcimsOptionText } from "./option-text";
function getDegreeRank(record) {
  const rawDegree = record.rawDegree || record.Degree || record.degree;
  const degreeText = normalizeIcimsOptionText(Array.isArray(rawDegree) ? rawDegree[0] : rawDegree);
  return !degreeText || /in progress|incomplete|some college|no degree/.test(degreeText) ? null : /\b(ph\.?d\.?|doctorate|doctoral|doctor of)\b/.test(degreeText) ? 5 : /\bmaster'?s?\b|^mba$/.test(degreeText) ? 4 : /\bbachelor'?s?\b/.test(degreeText) ? 3 : /\bassociate'?s?\b/.test(degreeText) ? 2 : /high school|\bged\b/.test(degreeText) ? 1 : null;
}
export function scopeIcimsEducationRecords(records, educationRules, sectionLabel) {
  if (!/highest\s+(?:level\s+of\s+)?(?:education|degree)/i.test(sectionLabel) || !educationRules.length || !educationRules.every(rule => rule.children?.length === 1 && /^degree\s*\*?$/i.test(rule.children[0].label.trim()))) return records;
  const completedRecords = records.filter(record => record.isCurrent !== true && record.currentlyStudying !== true && !/^(present|current|ongoing)$/i.test(String(record["End Date"] || record.endDate || "")));
  const rankedRecords = completedRecords.map(record => ({
    record,
    rank: getDegreeRank(record)
  }));
  if (!rankedRecords.length || rankedRecords.some(ranked => ranked.rank === null)) return [];
  const highestRanked = rankedRecords.reduce((best, ranked) => ranked.rank > best.rank ? ranked : best);
  return [highestRanked.record];
}

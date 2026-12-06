var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "scopeIcimsEducationRecords", () => scopeIcimsEducationRecords);
var _optionText = require("./option-text");
function getDegreeRank(record) {
  let rawDegree = record.rawDegree || record.Degree || record.degree,
    degreeText = (0, _optionText.normalizeIcimsOptionText)(Array.isArray(rawDegree) ? rawDegree[0] : rawDegree);
  return !degreeText || /in progress|incomplete|some college|no degree/.test(degreeText)
    ? null
    : /\b(ph\.?d\.?|doctorate|doctoral|doctor of)\b/.test(degreeText)
      ? 5
      : /\bmaster'?s?\b|^mba$/.test(degreeText)
        ? 4
        : /\bbachelor'?s?\b/.test(degreeText)
          ? 3
          : /\bassociate'?s?\b/.test(degreeText) ? 2 : /high school|\bged\b/.test(degreeText) ? 1 : null
}
function scopeIcimsEducationRecords(records, educationRules, sectionLabel) {
  if (!/highest\s+(?:level\s+of\s+)?(?:education|degree)/i.test(sectionLabel)
    || !educationRules.length
    || !educationRules.every(rule => rule.children?.length === 1 && /^degree\s*\*?$/i.test(rule.children[0].label.trim())))
    return records;
  let completedRecords = records.filter(record => true !== record.isCurrent
      && true !== record.currentlyStudying
      && !/^(present|current|ongoing)$/i.test(String(record["End Date"] || record.endDate || ""))),
    rankedRecords = completedRecords.map(record => ({ record: record, rank: getDegreeRank(record) }));
  if (!rankedRecords.length || rankedRecords.some(ranked => null === ranked.rank)) return [];
  let highestRanked = rankedRecords.reduce((best, ranked) => ranked.rank > best.rank ? ranked : best);
  return [highestRanked.record]
}

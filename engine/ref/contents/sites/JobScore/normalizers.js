var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function getEmployerFromRecord(record) {
  return String(record.Employer
      ?? record.employer
      ?? record.Company
      ?? record.company
      ?? record["Company Name"]
      ?? record.companyName
      ?? record.Organization
      ?? record.organization
      ?? "")
    .trim()
}
function getTitleFromRecord(record) {
  return String(record.Title
      ?? record.title
      ?? record["Job Title"]
      ?? record.jobTitle
      ?? record.Position
      ?? record.position
      ?? record.Role
      ?? record.role
      ?? "")
    .trim()
}
function getFirstNonEmptyValue(record, keys) {
  for (let key of keys) {
    let value = record[key];
    if (null != value && "" !== String(value).trim()) return value
  }
}
function isCurrentWorkExperienceRecord(record) {
  let currentValue = getFirstNonEmptyValue(
    record,
    ["isCurrent", "current", "Current", "Current Employer", "Currently Work Here"]
  );
  return true === currentValue
    || "true" === String(currentValue).toLowerCase()
    || "yes" === String(currentValue).toLowerCase()
    || "present" === String(currentValue).toLowerCase()
}
function normalizeJobScoreWorkExperienceRecord(record) {
  let normalizedRecord = { ...record },
    employer = getEmployerFromRecord(record),
    title = getTitleFromRecord(record),
    startDate = getFirstNonEmptyValue(
      record,
      ["Start", "start", "Start Date", "startDate", "start_date", "From", "from"]
    ),
    endDate = getFirstNonEmptyValue(record, ["End", "end", "End Date", "endDate", "end_date", "To", "to"]);
  return employer
    && !getFirstNonEmptyValue(normalizedRecord, ["Employer", "employer"])
    && (normalizedRecord.Employer = employer),
    title && !getFirstNonEmptyValue(normalizedRecord, ["Title", "title"]) && (normalizedRecord.Title = title),
    startDate && !getFirstNonEmptyValue(normalizedRecord, ["Start", "start"]) && (normalizedRecord.Start = startDate),
    endDate && !getFirstNonEmptyValue(normalizedRecord, ["End", "end"]) && (normalizedRecord.End = endDate),
    isCurrentWorkExperienceRecord(normalizedRecord) && (normalizedRecord.End = "present"),
    normalizedRecord
}
function normalizeWorkExperienceRecords(records) {
  if (!Array.isArray(records) || 0 === records.length) return [];
  let validRecords = records.map(normalizeJobScoreWorkExperienceRecord)
      .filter(record => getEmployerFromRecord(record) && getTitleFromRecord(record)),
    recordsWithEnd = validRecords.map(record => {
      let isCurrent = isCurrentWorkExperienceRecord(record);
      return isCurrent ? { ...record, End: "present" } : record
    }),
    recordsByEmployer = new Map;
  for (let record of recordsWithEnd) {
    let employer = getEmployerFromRecord(record);
    recordsByEmployer.has(employer) || recordsByEmployer.set(employer, []),
      recordsByEmployer.get(employer).push(record)
  }
  return Array.from(recordsByEmployer.values()).flat()
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getEmployerFromRecord", () => getEmployerFromRecord),
  parcelHelpers.export(exports, "getTitleFromRecord", () => getTitleFromRecord),
  parcelHelpers.export(
    exports,
    "isCurrentWorkExperienceRecord",
    () => isCurrentWorkExperienceRecord
  ),
  parcelHelpers.export(
    exports,
    "normalizeJobScoreWorkExperienceRecord",
    () => normalizeJobScoreWorkExperienceRecord
  ),
  parcelHelpers.export(
    exports,
    "normalizeWorkExperienceRecords",
    () => normalizeWorkExperienceRecords
  )

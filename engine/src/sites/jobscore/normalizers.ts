export function getEmployerFromRecord(record) {
  return String(record.Employer ?? record.employer ?? record.Company ?? record.company ?? record["Company Name"] ?? record.companyName ?? record.Organization ?? record.organization ?? "").trim();
}
export function getTitleFromRecord(record) {
  return String(record.Title ?? record.title ?? record["Job Title"] ?? record.jobTitle ?? record.Position ?? record.position ?? record.Role ?? record.role ?? "").trim();
}
function getFirstNonEmptyValue(record, keys) {
  for (const key of keys) {
    const value = record[key];
    if (value != null && String(value).trim() !== "") return value;
  }
}
export function isCurrentWorkExperienceRecord(record) {
  const currentValue = getFirstNonEmptyValue(record, ["isCurrent", "current", "Current", "Current Employer", "Currently Work Here"]);
  return currentValue === true || String(currentValue).toLowerCase() === "true" || String(currentValue).toLowerCase() === "yes" || String(currentValue).toLowerCase() === "present";
}
export function normalizeJobScoreWorkExperienceRecord(record) {
  const normalizedRecord = {
    ...record
  };
  const employer = getEmployerFromRecord(record);
  const title = getTitleFromRecord(record);
  const startDate = getFirstNonEmptyValue(record, ["Start", "start", "Start Date", "startDate", "start_date", "From", "from"]);
  const endDate = getFirstNonEmptyValue(record, ["End", "end", "End Date", "endDate", "end_date", "To", "to"]);
  if (employer && !getFirstNonEmptyValue(normalizedRecord, ["Employer", "employer"])) normalizedRecord.Employer = employer;
  if (title && !getFirstNonEmptyValue(normalizedRecord, ["Title", "title"])) normalizedRecord.Title = title;
  if (startDate && !getFirstNonEmptyValue(normalizedRecord, ["Start", "start"])) normalizedRecord.Start = startDate;
  if (endDate && !getFirstNonEmptyValue(normalizedRecord, ["End", "end"])) normalizedRecord.End = endDate;
  if (isCurrentWorkExperienceRecord(normalizedRecord)) normalizedRecord.End = "present";
  return normalizedRecord;
}
export function normalizeWorkExperienceRecords(records) {
  if (!Array.isArray(records) || records.length === 0) return [];
  const validRecords = records.map(normalizeJobScoreWorkExperienceRecord).filter(record => getEmployerFromRecord(record) && getTitleFromRecord(record));
  const recordsWithEnd = validRecords.map(record => {
    const isCurrent = isCurrentWorkExperienceRecord(record);
    return isCurrent ? {
      ...record,
      End: "present"
    } : record;
  });
  const recordsByEmployer = new Map();
  for (const record of recordsWithEnd) {
    const employer = getEmployerFromRecord(record);
    if (!recordsByEmployer.has(employer)) recordsByEmployer.set(employer, []);
    recordsByEmployer.get(employer).push(record);
  }
  return Array.from(recordsByEmployer.values()).flat();
}

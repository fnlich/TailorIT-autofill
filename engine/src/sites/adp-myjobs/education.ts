import { EDUCATION_LABEL_ALIASES } from "../../constants/sites/adp-myjobs";
export function prepareAdpMyJobsEducationRecord(rule, record) {
  if (Object.prototype.hasOwnProperty.call(record, rule.label)) return record;
  const aliasLabel = EDUCATION_LABEL_ALIASES[rule.label];
  return aliasLabel && Object.prototype.hasOwnProperty.call(record, aliasLabel) ? {
    ...record,
    [rule.label]: record[aliasLabel]
  } : record;
}

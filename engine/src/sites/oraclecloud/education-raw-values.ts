import { FIELD_TYPE } from "../../constants/core-enums";
import { normalizeGpaValue } from "../../utils/gpa";
import { getOracleDegreeStudyDegree } from "./degree-study";
import { getOracleSchoolCatalogAlias } from "./school-catalog-alias";
function firstNonEmptyString(value) {
  const values = Array.isArray(value) ? value : [value];
  for (const entry of values) {
    if (typeof entry !== "string") continue;
    const trimmed = entry.trim();
    if (trimmed) return trimmed;
  }
}
export function getOracleEducationRawValues(record, resumeEducation?) {
  const rawGpa = firstNonEmptyString(record.rawGpa) || firstNonEmptyString(resumeEducation?.gpa);
  return {
    rawSchool: firstNonEmptyString(record.rawSchool) || firstNonEmptyString(resumeEducation?.organization),
    rawMajor: firstNonEmptyString(record.rawMajor),
    rawDegree: firstNonEmptyString(record.rawDegree),
    ...(rawGpa?.includes("/") ? {
      rawGpa
    } : {})
  };
}
export function prepareOracleEducationResumeRecord(record, resumeEducation) {
  if (!record) return record;
  const rawValues = getOracleEducationRawValues(record, resumeEducation);
  const schoolAlias = getOracleSchoolCatalogAlias(rawValues.rawSchool);
  if (!schoolAlias) return record;
  const isSameSchool = getOracleSchoolCatalogAlias(firstNonEmptyString(resumeEducation?.organization)) === schoolAlias;
  return {
    ...record,
    rawSchool: rawValues.rawSchool,
    rawDegree: rawValues.rawDegree ?? (isSameSchool ? resumeEducation?.degree ?? resumeEducation?.accreditation : undefined),
    rawMajor: rawValues.rawMajor ?? (isSameSchool ? resumeEducation?.major : undefined)
  };
}
function getOracleOptionalGpaAnswer(record, rawGpa, gpaField) {
  const input = gpaField.$input;
  if (gpaField.type !== FIELD_TYPE.TEXT || gpaField.required || input?.tagName !== "INPUT" || !input.isConnected || input.checkVisibility?.() === false || input.required || input.getAttribute("aria-required") === "true") return;
  const isOracleGpaInput = input.name === "gpa" && input.matches(".input-row__control") && !!input.closest(".input-row.input-row--text");
  if (!isOracleGpaInput && input.type !== "number") return;
  const normalizedGpa = normalizeGpaValue(record.GPA);
  const recordGpa = firstNonEmptyString(record.rawGpa ?? record.GPA);
  const shouldClearGpa = recordGpa?.includes("/") || rawGpa && normalizeGpaValue(rawGpa) === normalizedGpa;
  if (!normalizedGpa || shouldClearGpa) return "";
  const gpaNumber = Number(normalizedGpa);
  if (isOracleGpaInput && (!/^\d+(?:\.\d{1,2})?$/.test(normalizedGpa) || gpaNumber < 1 || gpaNumber > 100)) return "";
  const probeInput = input.cloneNode(false);
  probeInput.value = normalizedGpa;
  return probeInput.value && probeInput.checkValidity() ? normalizedGpa : "";
}
export function prepareOracleEducationRecord(record, rawValues, rule) {
  const merged = {
    ...record,
    ...rawValues
  };
  const rawSchool = firstNonEmptyString(rawValues.rawSchool);
  if (rule.type !== FIELD_TYPE.EDUCATION) return merged;
  const children = rule.children || [];
  const gpaFields = children.filter(child => child.label === "GPA");
  if (gpaFields.length === 1) {
    const gpaValue = getOracleOptionalGpaAnswer(record, rawValues.rawGpa, gpaFields[0]);
    if (gpaValue !== undefined) merged.GPA = gpaValue;
  }
  if (!rawSchool) return merged;
  if (rule.__oracleDegreeStudyOnly === true && children.length === 2) {
    const degreeFields = children.filter(child => child.label === "Degree" && child.type === FIELD_TYPE.LISTBOX);
    const areaOfStudyFields = children.filter(child => child.label === "Area of Study" && child.type === FIELD_TYPE.TEXT && child.$input?.getAttribute?.("name") === "areaOfStudy");
    if (degreeFields.length === 1 && areaOfStudyFields.length === 1) {
      const degree = getOracleDegreeStudyDegree(merged, degreeFields[0].options);
      if (degree) merged.Degree = [degree];
    }
  }
  const educatorFields = children.filter(child => child.$input?.getAttribute?.("name") === "educator");
  if (educatorFields.length !== 1) return merged;
  const educatorField = educatorFields[0];
  const educatorInput = educatorField.$input;
  if (educatorField.type !== FIELD_TYPE.TEXT || educatorInput.tagName !== "INPUT" || educatorInput.type !== "text" || educatorInput.isConnected !== true || educatorInput.checkVisibility?.() === false || !educatorField.label?.trim() || children.filter(child => child.label === educatorField.label).length !== 1) return merged;
  const dialog = educatorInput.closest("timeline-form-builder.timeline-form-dialog__content");
  const educatorInputs = dialog?.querySelectorAll('input[name="educator"]');
  if (educatorInputs && educatorInputs.length === 1 && educatorInputs[0] === educatorInput) merged[educatorField.label] = rawSchool;
  return merged;
}

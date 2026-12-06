var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getOracleEducationRawValues",
    () => getOracleEducationRawValues
  ),
  parcelHelpers.export(
    exports,
    "prepareOracleEducationResumeRecord",
    () => prepareOracleEducationResumeRecord
  ),
  parcelHelpers.export(
    exports,
    "prepareOracleEducationRecord",
    () => prepareOracleEducationRecord
  );
var _enums = require("../../../core/enums"),
  _gpa = require("../../../utils/gpa"),
  _degreeStudy = require("./degree-study"),
  _schoolCatalogAlias = require("./school-catalog-alias");
function firstNonEmptyString(value) {
  let values = Array.isArray(value) ? value : [value];
  for (let entry of values) {
    if ("string" != typeof entry) continue;
    let trimmed = entry.trim();
    if (trimmed) return trimmed
  }
}
function getOracleEducationRawValues(record, resumeEducation) {
  let rawGpa = firstNonEmptyString(record.rawGpa) || firstNonEmptyString(resumeEducation?.gpa);
  return {
    rawSchool: firstNonEmptyString(record.rawSchool) || firstNonEmptyString(resumeEducation?.organization),
    rawMajor: firstNonEmptyString(record.rawMajor),
    rawDegree: firstNonEmptyString(record.rawDegree),
    ...rawGpa?.includes("/") ? { rawGpa: rawGpa } : {}
  }
}
function prepareOracleEducationResumeRecord(record, resumeEducation) {
  if (!record) return record;
  let rawValues = getOracleEducationRawValues(record, resumeEducation),
    schoolAlias = (0, _schoolCatalogAlias.getOracleSchoolCatalogAlias)(rawValues.rawSchool);
  if (!schoolAlias) return record;
  let isSameSchool = (0, _schoolCatalogAlias.getOracleSchoolCatalogAlias)(firstNonEmptyString(resumeEducation?.organization)) === schoolAlias;
  return {
    ...record,
    rawSchool: rawValues.rawSchool,
    rawDegree: rawValues.rawDegree ?? (isSameSchool ? resumeEducation?.degree ?? resumeEducation?.accreditation : undefined),
    rawMajor: rawValues.rawMajor ?? (isSameSchool ? resumeEducation?.major : undefined)
  }
}
function getOracleOptionalGpaAnswer(record, rawGpa, gpaField) {
  let input = gpaField.$input;
  if (gpaField.type !== _enums.FIELD_TYPE.TEXT
    || gpaField.required
    || input?.tagName !== "INPUT"
    || !input.isConnected
    || input.checkVisibility?.() === false
    || input.required
    || "true" === input.getAttribute("aria-required"))
    return;
  let isOracleGpaInput = "gpa" === input.name && input.matches(".input-row__control") && !!input.closest(".input-row.input-row--text");
  if (!isOracleGpaInput && "number" !== input.type) return;
  let normalizedGpa = (0, _gpa.normalizeGpaValue)(record.GPA),
    recordGpa = firstNonEmptyString(record.rawGpa ?? record.GPA),
    shouldClearGpa = recordGpa?.includes("/") || rawGpa && (0, _gpa.normalizeGpaValue)(rawGpa) === normalizedGpa;
  if (!normalizedGpa || shouldClearGpa) return "";
  let gpaNumber = Number(normalizedGpa);
  if (isOracleGpaInput && (!/^\d+(?:\.\d{1,2})?$/.test(normalizedGpa) || gpaNumber < 1 || gpaNumber > 100)) return "";
  let probeInput = input.cloneNode(false);
  return probeInput.value = normalizedGpa,
    probeInput.value && probeInput.checkValidity() ? normalizedGpa : ""
}
function prepareOracleEducationRecord(record, rawValues, rule) {
  let merged = { ...record, ...rawValues },
    rawSchool = firstNonEmptyString(rawValues.rawSchool);
  if (rule.type !== _enums.FIELD_TYPE.EDUCATION) return merged;
  let children = rule.children || [],
    gpaFields = children.filter(child => "GPA" === child.label);
  if (1 === gpaFields.length) {
    let gpaValue = getOracleOptionalGpaAnswer(record, rawValues.rawGpa, gpaFields[0]);
    undefined !== gpaValue && (merged.GPA = gpaValue)
  }
  if (!rawSchool) return merged;
  if (true === rule.__oracleDegreeStudyOnly && 2 === children.length) {
    let degreeFields = children.filter(child => "Degree" === child.label && child.type === _enums.FIELD_TYPE.LISTBOX),
      areaOfStudyFields = children.filter(child => "Area of Study" === child.label
        && child.type === _enums.FIELD_TYPE.TEXT
        && child.$input?.getAttribute?.("name") === "areaOfStudy");
    if (1 === degreeFields.length && 1 === areaOfStudyFields.length) {
      let degree = (0, _degreeStudy.getOracleDegreeStudyDegree)(merged, degreeFields[0].options);
      degree && (merged.Degree = [degree])
    }
  }
  let educatorFields = children.filter(child => child.$input?.getAttribute?.("name") === "educator");
  if (1 !== educatorFields.length) return merged;
  let educatorField = educatorFields[0],
    educatorInput = educatorField.$input;
  if (educatorField.type !== _enums.FIELD_TYPE.TEXT
    || "INPUT" !== educatorInput.tagName
    || "text" !== educatorInput.type
    || true !== educatorInput.isConnected
    || educatorInput.checkVisibility?.() === false
    || !educatorField.label?.trim()
    || 1 !== children.filter(child => child.label === educatorField.label).length)
    return merged;
  let dialog = educatorInput.closest("timeline-form-builder.timeline-form-dialog__content"),
    educatorInputs = dialog?.querySelectorAll('input[name="educator"]');
  return educatorInputs
    && 1 === educatorInputs.length
    && educatorInputs[0] === educatorInput
    && (merged[educatorField.label] = rawSchool),
    merged
}

import { transFormDateNumberToEg } from "../../utils/date";
import { getOracleDegreeStudyDegree } from "./degree-study";
import { getOracleSchoolCatalogAlias } from "./school-catalog-alias";
import { ALLOWED_LABELS, MATCHES_FLAT_DEGREE_REQUIRED_LABELS, MATCH_ORACLE_MISSING_MAJOR_REQUIRED_LABELS, EDUCATOR_LABELS, EDUCATOR_DEGREE_LABELS, SCHOOL_LABEL, LEVEL_LABEL, LEVEL_DETAIL_LABEL, SUBJECT_LABEL, UNDATED_LABELS } from "../../constants/sites/oraclecloud";
const toText = value => Array.isArray(value) ? value.map(toText).filter(Boolean).join(" ") : value == null ? "" : String(value).trim();
const normalize = value => toText(value).toLowerCase().replace(/\s+/g, " ");
const normalizeSchoolName = value => normalize(value).replace(/\s*[:,]\s*/g, ", ");
export function getOracleEmptyEducationDraftClasses(snapshot) {
  const emptyDraftClasses = snapshot?.emptyDraftClasses;
  return snapshot?.ready === false && Array.isArray(snapshot.rows) && snapshot.rows.length === 0 && !snapshot.repairDegree && Array.isArray(emptyDraftClasses) && emptyDraftClasses.length > 0 && emptyDraftClasses.length <= 50 && emptyDraftClasses.every(className => typeof className === "string" && /^beautiful-timeline-item--educations__\d+$/.test(className)) && new Set(emptyDraftClasses).size === emptyDraftClasses.length ? [...emptyDraftClasses].sort() : null;
}
const toYearMonth = value => {
  const monthYearMatch = toText(value).match(/^(\d{2})\/(\d{4})$/);
  const isoDate = monthYearMatch ? `${monthYearMatch[2]}-${monthYearMatch[1]}` : toText(value);
  const isoMatch = isoDate.match(/^(\d{4})-(\d{2})(?:-\d{2})?$/);
  return isoMatch && +isoMatch[2] >= 1 && +isoMatch[2] <= 12 ? `${isoMatch[1]}-${isoMatch[2]}` : "";
};
const resumeDateToYearMonth = value => {
  const text = toText(value);
  const usDateMatch = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!usDateMatch) return toYearMonth(value);
  const year = transFormDateNumberToEg(text, "year");
  return year ? `${year}-${usDateMatch[1].padStart(2, "0")}` : "";
};
function matchesDegreeLevel(record, degreeLabel) {
  const normalizeApostrophes = value => normalize(value).replace(/[\u2019\u2018]/g, "'");
  const expectedLevel = normalizeApostrophes(degreeLabel).match(/^(bachelor|master)(?:'s|s)?(?: degree)?$/)?.[1];
  const getDegreeLevel = value => normalizeApostrophes(value).match(/^(bachelor|master)(?:'s|s)?(?: degree| of [a-z ]+)?$/)?.[1];
  return !!expectedLevel && getDegreeLevel(record.Degree) === expectedLevel && getDegreeLevel(toText(record.rawDegree).split(",")[0]) === expectedLevel;
}
function matchesMasterOfScience(record, degreeLabel) {
  const isMasterOfScienceLabel = value => ["master of science", "ms", "msc"].includes(normalize(value).replace(/\./g, ""));
  return normalize(toText(record.rawDegree).split(",")[0]) === "master of science" && isMasterOfScienceLabel(record.Degree) && isMasterOfScienceLabel(degreeLabel);
}
function matchesSchoolCatalogAliasRow(record, row) {
  const fields = row.fields;
  const undatedIdentity = row.undatedIdentity;
  if (!undatedIdentity?.cityOmitted || !undatedIdentity.countryOmitted || undatedIdentity.majorLabel !== "Major" || undatedIdentity.institutionLabels || fields.Graduated !== "Y" || !["Yes", "No"].includes(fields["Most recent or current education"])) return false;
  if (Object.keys(fields).some(label => !ALLOWED_LABELS.includes(label))) return false;
  const schoolAlias = getOracleSchoolCatalogAlias(toText(record.rawSchool));
  if (!schoolAlias || normalize(fields.School) !== normalize(schoolAlias.label)) return false;
  const aliasNames = [schoolAlias.source, schoolAlias.label].map(normalize);
  if ([record.School, record["School Name"], record["School or University"]].map(normalize).some(schoolName => schoolName && !aliasNames.includes(schoolName))) return false;
  const [degreeTitle, ...majorParts] = toText(record.rawDegree).split(",");
  const normalizedDegreeTitle = normalize(degreeTitle);
  const expectedDegree = {
    "master of science": "ms - master of science",
    "bachelor of science": "bs - bachelor of science"
  }[normalizedDegreeTitle];
  const recordDegree = normalize(record.Degree);
  const major = normalize(record.rawMajor || majorParts.join(","));
  return !!expectedDegree && normalize(fields.Degree) === expectedDegree && (!recordDegree || [expectedDegree, normalizedDegreeTitle, normalize(record.rawDegree)].includes(recordDegree)) && !!major && normalize(fields.Major) === major && [record.Major, record.Study].map(normalize).every(recordMajor => !recordMajor || recordMajor === major);
}
function matchesProgramStudyFields(record, fields) {
  const degreeTitle = normalize(toText(record.rawDegree).split(",")[0]);
  const degreeLevel = fields["Degree Type"] === "Master's Degree (±18 years)" ? "master" : fields["Degree Type"] === "Bachelor's Degree (±16 years)" ? "bachelor" : "";
  return !!degreeLevel && RegExp(`^${degreeLevel}(?:'s|s)?(?: of | degree|$)`).test(degreeTitle) && !!normalize(record.rawSchool) && normalize(record["Degree Type"]) === normalize(fields["Degree Type"]) && !!normalize(fields["Program of Study"]) && normalize(record["Program of Study"]) === normalize(fields["Program of Study"]) && normalize(record.rawMajor || toText(record.rawDegree).split(",").slice(1).join(",")) === normalize(fields["Program of Study"]);
}
export function matchOracleDegreeRepair(records, snapshot) {
  const repairDegree = snapshot?.repairDegree;
  if (!repairDegree || !/^beautiful-timeline-item--educations__\d+$/.test(repairDegree.cardClass)) return -1;
  const matchIndexes = records.flatMap((record, index) => normalize(record.School || record["School or University"] || record.rawSchool) === normalize(repairDegree.school) && normalize(record.Degree) && toYearMonth(repairDegree.start) && toYearMonth(repairDegree.end) && toYearMonth(record["Start Date"] || record.Start) === toYearMonth(repairDegree.start) && toYearMonth(record["End Date"] || record.End) === toYearMonth(repairDegree.end) ? [index] : []);
  return matchIndexes.length === 1 ? matchIndexes[0] : -1;
}
export function matchOracleMissingSchool(records, snapshot) {
  if (!snapshot?.ready) return null;
  const missingSchoolRows = snapshot.rows.filter(candidateRow => candidateRow.missingSchoolCardClass || candidateRow.missingSchoolFlatCardId);
  if (!missingSchoolRows.length) return null;
  const row = missingSchoolRows[0];
  if (row.programStudySchema) {
    if (!/^beautiful-timeline-item--educations__\d+$/.test(row.missingSchoolCardClass || "") || Object.keys(row.fields).some(label => !["Degree Type", "Program of Study"].includes(label))) return null;
    const programMatchIndexes = records.flatMap((record, index) => matchesProgramStudyFields(record, row.fields) ? [index] : []);
    return programMatchIndexes.length !== 1 || snapshot.rows.filter(otherRow => ["Degree Type", "Program of Study"].every(label => otherRow.fields[label] === row.fields[label])).length !== 1 ? null : {
      index: programMatchIndexes[0],
      cardClass: row.missingSchoolCardClass,
      school: toText(records[programMatchIndexes[0]].rawSchool)
    };
  }
  if (row.missingSchoolFlatCardId) {
    if (!/^tile-\d+$/.test(row.missingSchoolFlatCardId) || row.fields.School || row.fields["School Name"] || row.fields["Start Date"] || row.fields["End Date"] || row.datedIdentity) return null;
    const matchesFlatDegree = record => {
      const fields = row.fields;
      const degreeTitle = normalize(toText(record.rawDegree).split(",")[0]);
      return Object.keys(fields).length === MATCHES_FLAT_DEGREE_REQUIRED_LABELS.length && MATCHES_FLAT_DEGREE_REQUIRED_LABELS.every(label => normalize(fields[label])) && normalize(record.Degree) === normalize(fields.Degree) && normalize(record.Major) === normalize(fields.Major) && normalize(record.rawMajor || toText(record.rawDegree).split(",").slice(1).join(",")) === normalize(fields.Major) && (fields.Degree === "MS - Master of Science" && degreeTitle === "master of science" || fields.Degree === "Bachelor's Degree (±16 years)" && /^bachelor of [a-z ]+$/.test(degreeTitle));
    };
    const flatMatchIndexes = records.flatMap((record, index) => normalize(record.rawSchool) && (matchesDegreeLevel(record, row.fields.Degree) || matchesFlatDegree(record)) && normalize(row.fields.Country) && normalize(record.Country) === normalize(row.fields.Country) && normalize(row.fields.City) && normalize(record.City) === normalize(row.fields.City) && (!row.fields.Major || normalize(record.rawMajor || toText(record.rawDegree).split(",").slice(1).join(",").trim()) === normalize(row.fields.Major)) ? [index] : []);
    return flatMatchIndexes.length !== 1 || snapshot.rows.filter(otherRow => ["Degree", "Country", "City"].every(label => otherRow.fields[label] === row.fields[label])).length !== 1 ? null : {
      index: flatMatchIndexes[0],
      cardId: row.missingSchoolFlatCardId,
      school: toText(records[flatMatchIndexes[0]].rawSchool)
    };
  }
  if (!/^beautiful-timeline-item--educations__\d+$/.test(row.missingSchoolCardClass) || row.fields.School || row.fields["School Name"] || row.datedIdentity || !toYearMonth(row.fields["Start Date"]) || !toYearMonth(row.fields["End Date"])) return null;
  const datedMatchIndexes = records.flatMap((record, index) => {
    const degreeTitle = toText(record.rawDegree).split(",")[0];
    const major = record.rawMajor || toText(record.rawDegree).split(",").slice(1).join(",").trim();
    return normalize(record.rawSchool) && normalize(degreeTitle) === normalize(row.fields.Degree) && normalize(major) && normalize(major) === normalize(row.fields.Major) && toYearMonth(record["Start Date"] || record.Start) === toYearMonth(row.fields["Start Date"]) && toYearMonth(record["End Date"] || record.End) === toYearMonth(row.fields["End Date"]) ? [index] : [];
  });
  return datedMatchIndexes.length !== 1 || snapshot.rows.filter(otherRow => ["Degree", "Major", "Start Date", "End Date"].every(label => otherRow.fields[label] === row.fields[label])).length !== 1 ? null : {
    index: datedMatchIndexes[0],
    cardClass: row.missingSchoolCardClass,
    school: toText(records[datedMatchIndexes[0]].rawSchool)
  };
}
export function matchOracleMissingMajor(records, snapshot) {
  const repairMajor = snapshot?.repairMajor;
  if (!repairMajor || snapshot?.ready !== false || !/^tile-\d+$/.test(repairMajor.cardId)) return null;
  const fields = repairMajor.fields;
  if (Object.keys(fields).length !== MATCH_ORACLE_MISSING_MAJOR_REQUIRED_LABELS.length || !MATCH_ORACLE_MISSING_MAJOR_REQUIRED_LABELS.every(label => normalize(fields[label])) || fields.Graduated !== "Y") return null;
  const matches = records.flatMap((record, index) => {
    const major = toText(record.Major);
    const degreeParts = toText(record.rawDegree).split(",");
    const degreeMatch = fields.Degree.match(/^(Bachelor|Master)'s Degree \(\u00b1(16|18) years\)$/);
    return major && normalize(record.rawSchool) === normalize(fields.School) && normalize(record.School) === normalize(fields.School) && normalize(record.Degree) === normalize(fields.Degree) && normalize(record.Country) === normalize(fields.Country) && normalize(record.City) === normalize(fields.City) && ["graduated", "y"].includes(normalize(record.Graduated)) && degreeMatch && (degreeMatch[1] === "Bachelor" ? degreeMatch[2] === "16" : degreeMatch[2] === "18") && RegExp(`^${degreeMatch[1]} of [a-z ]+$`, "i").test(degreeParts[0].trim()) && normalize(record.rawMajor || degreeParts.slice(1).join(",")) === normalize(major) ? [{
      index,
      major
    }] : [];
  });
  if (matches.length !== 1) return null;
  const match = matches[0];
  const plan = planOracleEducationResume(records, {
    ready: true,
    rows: [...snapshot.rows, {
      undatedSchema: true,
      fields: {
        ...fields,
        Major: match.major
      }
    }]
  });
  return plan.ready ? {
    ...match,
    cardId: repairMajor.cardId
  } : null;
}
function matchesInstitutionOnlyFields(record, fields, allowMissing = false) {
  const school = toText(record.rawSchool);
  const major = toText(record.rawMajor || toText(record.rawDegree).split(",").slice(1).join(","));
  return !!school && !!major && normalize(record.Major) === normalize(major) && (!toText(record["Education Institution"]) || normalize(record["Education Institution"]) === normalize(school)) && matchesDegreeLevel(record, fields.Degree) && Object.keys(fields).every(label => ["Degree", "Major", "Education Institution"].includes(label)) && (allowMissing && !fields.Major || normalize(fields.Major) === normalize(major)) && (allowMissing && !fields["Education Institution"] || normalize(fields["Education Institution"]) === normalize(school));
}
export function matchOraclePartialInstitution(records, snapshot) {
  if (!snapshot?.ready || records.length < 2 || records.length !== snapshot.rows.length || !snapshot.rows.every(row => /^tile-\d+$/.test(row.institutionOnlyCardId || "")) || new Set(snapshot.rows.map(row => row.institutionOnlyCardId)).size !== snapshot.rows.length) return null;
  const partialRows = snapshot.rows.filter(row => !row.fields.Major || !row.fields["Education Institution"]);
  if (partialRows.length !== 1) return null;
  const partialRow = partialRows[0];
  const usedIndexes = new Set();
  for (const completeRow of snapshot.rows.filter(row => row !== partialRow)) {
    const matchIndexes = records.flatMap((record, index) => matchesInstitutionOnlyFields(record, completeRow.fields) ? [index] : []);
    if (matchIndexes.length !== 1 || usedIndexes.has(matchIndexes[0])) return null;
    usedIndexes.add(matchIndexes[0]);
  }
  const partialMatchIndexes = records.flatMap((record, index) => matchesInstitutionOnlyFields(record, partialRow.fields, true) ? [index] : []);
  if (partialMatchIndexes.length !== 1 || usedIndexes.has(partialMatchIndexes[0])) return null;
  const matchIndex = partialMatchIndexes[0];
  const matchedRecord = records[matchIndex];
  return {
    index: matchIndex,
    cardId: partialRow.institutionOnlyCardId,
    school: toText(matchedRecord.rawSchool),
    major: toText(matchedRecord.rawMajor || toText(matchedRecord.rawDegree).split(",").slice(1).join(","))
  };
}
export function planOracleEducationResume(records, snapshot) {
  const matched = [];
  const notReady = () => ({
    ready: false,
    matched: []
  });
  if (!snapshot?.ready || !Array.isArray(snapshot.rows) || !snapshot.rows.length) return notReady();
  for (const row of snapshot.rows) {
    if (row.institutionOnlyCardId) {
      if (!/^tile-\d+$/.test(row.institutionOnlyCardId)) return notReady();
      const institutionOnlyMatches = records.flatMap((record, index) => matchesInstitutionOnlyFields(record, row.fields) ? [index] : []);
      if (institutionOnlyMatches.length !== 1 || matched.some(entry => entry.index === institutionOnlyMatches[0])) return notReady();
      matched.push({
        index: institutionOnlyMatches[0],
        fields: row.fields
      });
      continue;
    }
    if (row.datedEducatorSchema === true) {
      const educatorFields = row.fields;
      const educator = normalize(educatorFields.Educator);
      if (row.undatedSchema || row.acquiredDateSchema || row.yearAcquiredSchema || row.endDateOnlySchema || row.programStudySchema || row.qualificationSubjectSchema || row.schoolDisciplineLevelSchema || row.degreeStudySchema || row.datedIdentity || row.undatedIdentity || Object.keys(educatorFields).some(label => ![...EDUCATOR_LABELS, "Completed Amount"].includes(label)) || !EDUCATOR_LABELS.every(label => normalize(educatorFields[label]))) return notReady();
      const {
        Educator: educatorName,
        ...otherFields
      } = educatorFields;
      const educatorMatches = records.flatMap((record, index) => {
        const recordSchoolNames = [record.School, record["School Name"], record["School or University"], record.Educator, record.rawSchool].map(normalize).filter(Boolean);
        if (!normalize(record.rawSchool) || recordSchoolNames.some(name => name !== educator)) return [];
        const plan = planOracleEducationResume([record], {
          ready: true,
          rows: [{
            fields: {
              ...otherFields,
              School: educatorName
            }
          }]
        });
        return plan.ready ? [index] : [];
      });
      if (educatorMatches.length !== 1 || matched.some(entry => entry.index === educatorMatches[0])) return notReady();
      matched.push({
        index: educatorMatches[0],
        fields: educatorFields
      });
      continue;
    }
    if (row.fields.Educator) {
      const educatorDegreeFields = row.fields;
      if (Object.keys(educatorDegreeFields).length !== EDUCATOR_DEGREE_LABELS.length || !EDUCATOR_DEGREE_LABELS.every(label => normalize(educatorDegreeFields[label])) || !toYearMonth(educatorDegreeFields["Start Date"]) || !toYearMonth(educatorDegreeFields["End Date"]) || educatorDegreeFields["Year Acquired"] !== toYearMonth(educatorDegreeFields["End Date"]).slice(0, 4) || educatorDegreeFields.Graduated !== "Y" || educatorDegreeFields["Terminal Degree for Discipline"] !== "No") return notReady();
      const educatorDegreeMatches = records.flatMap((record, index) => {
        const degreeTitle = normalize(toText(record.rawDegree).split(",")[0]);
        const isDegreeLevelMatch = educatorDegreeFields.Degree === "Graduate Program" ? /^master(?: of |'s| degree)/.test(degreeTitle) : educatorDegreeFields.Degree === "Bachelor's" && /^bachelor(?: of |'s| degree)/.test(degreeTitle);
        return isDegreeLevelMatch && normalize(record.Degree) === normalize(educatorDegreeFields.Degree) && normalize(record.School) === normalize(educatorDegreeFields.Educator) && normalize(record.rawSchool) === normalize(educatorDegreeFields.Educator) && (!normalize(record.Educator) || normalize(record.Educator) === normalize(educatorDegreeFields.Educator)) && normalize(record.Major) === normalize(educatorDegreeFields.Major) && normalize(record.rawMajor || toText(record.rawDegree).split(",").slice(1).join(",")) === normalize(educatorDegreeFields.Major) && normalize(record.Country) === normalize(educatorDegreeFields.Country) && toText(record.GPA) === educatorDegreeFields.GPA && toText(record["Year Acquired"]) === educatorDegreeFields["Year Acquired"] && resumeDateToYearMonth(record["Start Date"]) === toYearMonth(educatorDegreeFields["Start Date"]) && resumeDateToYearMonth(record["End Date"]) === toYearMonth(educatorDegreeFields["End Date"]) && (!toText(record["Date Acquired"]) || resumeDateToYearMonth(record["Date Acquired"]) === toYearMonth(educatorDegreeFields["End Date"])) && ["graduated", "y"].includes(normalize(record.Graduated)) && ["", "no"].includes(normalize(record["Terminal Degree for Discipline"])) ? [index] : [];
      });
      if (educatorDegreeMatches.length !== 1 || matched.some(entry => entry.index === educatorDegreeMatches[0])) return notReady();
      matched.push({
        index: educatorDegreeMatches[0],
        fields: educatorDegreeFields
      });
      continue;
    }
    if (row.yearAcquiredSchema) {
      const yearAcquiredFields = row.fields;
      const yearAcquired = yearAcquiredFields["Year Acquired"];
      const degreeLevel = yearAcquiredFields.Degree === "Master's Degree (±18 years)" ? "master" : yearAcquiredFields.Degree === "Bachelor's Degree (±16 years)" ? "bachelor" : "";
      if (!degreeLevel || !/^\d{4}$/.test(yearAcquired || "") || Object.keys(yearAcquiredFields).some(label => !["School", "Degree", "Major", "Country", "Year Acquired", "GPA", "Graduated"].includes(label))) return notReady();
      const yearAcquiredMatches = records.flatMap((record, index) => {
        const dateAcquired = toText(record["Date Acquired"]);
        const acquiredYear = dateAcquired ? resumeDateToYearMonth(dateAcquired).slice(0, 4) : yearAcquired;
        return normalize(yearAcquiredFields.School) && normalize(yearAcquiredFields.Major) && normalize(record.School) === normalize(yearAcquiredFields.School) && normalize(record.rawSchool) === normalize(yearAcquiredFields.School) && normalize(record.Degree) === normalize(yearAcquiredFields.Degree) && RegExp(`^${degreeLevel}(?:'s|s)?(?: of | degree|$)`).test(normalize(toText(record.rawDegree).split(",")[0])) && normalize(record.Major) === normalize(yearAcquiredFields.Major) && normalize(record.rawMajor || toText(record.rawDegree).split(",").slice(1).join(",")) === normalize(yearAcquiredFields.Major) && toText(record["Year Acquired"]) === yearAcquired && acquiredYear === yearAcquired ? [index] : [];
      });
      if (yearAcquiredMatches.length !== 1 || matched.some(entry => entry.index === yearAcquiredMatches[0])) return notReady();
      matched.push({
        index: yearAcquiredMatches[0],
        fields: yearAcquiredFields
      });
      continue;
    }
    if (row.fields.Institution) {
      const institutionFields = row.fields;
      if (Object.keys(institutionFields).some(label => !["Institution", "Education Level", "Program", "Start Date", "End Date", "Country", "City", "Graduated"].includes(label)) || !["Institution", "Education Level", "Program", "Country", "City"].every(label => normalize(institutionFields[label])) || !toYearMonth(institutionFields["Start Date"]) || !toYearMonth(institutionFields["End Date"]) || institutionFields.Graduated && institutionFields.Graduated !== "Y") return notReady();
      const institutionMatches = records.flatMap((record, index) => {
        const major = record.rawMajor || toText(record.rawDegree).split(",").slice(1).join(",");
        const levelRecord = {
          ...record,
          Degree: record["Education Level"]
        };
        return normalize(record.Institution) === normalize(institutionFields.Institution) && normalize(record.rawSchool) === normalize(institutionFields.Institution) && (!normalize(record.School) || normalize(record.School) === normalize(institutionFields.Institution)) && (normalize(record.Degree) === normalize(record.rawDegree) || normalize(record.Degree) === normalize(record["Education Level"])) && matchesDegreeLevel(levelRecord, institutionFields["Education Level"]) && normalize(record.Program) === normalize(institutionFields.Program) && normalize(major) === normalize(institutionFields.Program) && normalize(record.Country) === normalize(institutionFields.Country) && normalize(record.City) === normalize(institutionFields.City) && resumeDateToYearMonth(record["Start Date"]) === toYearMonth(institutionFields["Start Date"]) && resumeDateToYearMonth(record["End Date"]) === toYearMonth(institutionFields["End Date"]) ? [index] : [];
      });
      if (institutionMatches.length !== 1 || matched.some(entry => entry.index === institutionMatches[0])) return notReady();
      matched.push({
        index: institutionMatches[0],
        fields: institutionFields
      });
      continue;
    }
    if (row.fields["School / College / University"]) {
      const collegeFields = row.fields;
      const collegeLabels = [SCHOOL_LABEL, LEVEL_LABEL, LEVEL_DETAIL_LABEL, SUBJECT_LABEL, "Start Date", "End Date", "Country", "City"];
      if (Object.keys(collegeFields).length !== collegeLabels.length || !collegeLabels.every(label => normalize(collegeFields[label])) || !toYearMonth(collegeFields["Start Date"]) || !toYearMonth(collegeFields["End Date"]) || normalize(collegeFields[LEVEL_LABEL]) !== normalize(collegeFields[LEVEL_DETAIL_LABEL])) return notReady();
      const collegeMatches = records.flatMap((record, index) => normalize(record[SCHOOL_LABEL]) === normalize(collegeFields[SCHOOL_LABEL]) && normalize(record.rawSchool) === normalize(collegeFields[SCHOOL_LABEL]) && normalize(record[LEVEL_LABEL]) === normalize(collegeFields[LEVEL_LABEL]) && normalize(record[LEVEL_DETAIL_LABEL]) === normalize(collegeFields[LEVEL_DETAIL_LABEL]) && matchesDegreeLevel({
        ...record,
        Degree: record[LEVEL_LABEL]
      }, collegeFields[LEVEL_LABEL]) && normalize(record[SUBJECT_LABEL]) === normalize(collegeFields[SUBJECT_LABEL]) && normalize(record.rawMajor || toText(record.rawDegree).split(",").slice(1).join(",")) === normalize(collegeFields[SUBJECT_LABEL]) && normalize(record.Country) === normalize(collegeFields.Country) && normalize(record.City) === normalize(collegeFields.City) && resumeDateToYearMonth(record["Start Date"]) === toYearMonth(collegeFields["Start Date"]) && resumeDateToYearMonth(record["End Date"]) === toYearMonth(collegeFields["End Date"]) ? [index] : []);
      if (collegeMatches.length !== 1 || matched.some(entry => entry.index === collegeMatches[0])) return notReady();
      matched.push({
        index: collegeMatches[0],
        fields: collegeFields
      });
      continue;
    }
    if (row.schoolDisciplineLevelSchema === true) {
      const disciplineFields = row.fields;
      if (Object.keys(disciplineFields).length !== 3 || !["School", "Degree", "Education Level"].every(label => normalize(disciplineFields[label]))) return notReady();
      const disciplineMatches = records.flatMap((record, index) => normalize(record.School) === normalize(disciplineFields.School) && normalize(record.rawSchool) === normalize(disciplineFields.School) && normalize(record.Degree) === normalize(disciplineFields.Degree) && matchesDegreeLevel({
        ...record,
        Degree: record["Education Level"]
      }, disciplineFields["Education Level"]) ? [index] : []);
      if (disciplineMatches.length !== 1 || matched.some(entry => entry.index === disciplineMatches[0])) return notReady();
      matched.push({
        index: disciplineMatches[0],
        fields: disciplineFields
      });
      continue;
    }
    const hasInstitutionLabels = row.undatedSchema === true && row.undatedIdentity?.institutionLabels === true;
    if (hasInstitutionLabels && (row.undatedIdentity?.majorLabel !== "Area of Study" || row.undatedIdentity.cityOmitted || row.undatedIdentity.countryOmitted || ["School", "School Name", "Degree", "Country", "Major"].some(label => row.fields[label]?.trim()))) return notReady();
    const fields = hasInstitutionLabels ? {
      ...row.fields,
      School: row.fields["Educational Institution"],
      Degree: row.fields["Education Level"],
      Country: row.fields["Country/Region"]
    } : row.fields;
    if (row.programStudySchema) {
      if (Object.keys(fields).some(label => !["Degree Type", "Program of Study", "School"].includes(label)) || !normalize(fields.School)) return notReady();
      const programMatches = records.flatMap((record, index) => matchesProgramStudyFields(record, fields) && normalizeSchoolName(record.rawSchool) === normalizeSchoolName(fields.School) ? [index] : []);
      if (programMatches.length !== 1 || matched.some(entry => entry.index === programMatches[0])) return notReady();
      matched.push({
        index: programMatches[0],
        fields
      });
      continue;
    }
    if (row.endDateOnlySchema === true) {
      if (row.undatedSchema || row.acquiredDateSchema || row.degreeStudySchema || row.qualificationSubjectSchema || row.datedIdentity || Object.keys(fields).some(label => /date|year/i.test(label) && label !== "End Date") || !["School", "Degree", "Area of Study"].every(label => normalize(fields[label])) || !toYearMonth(fields["End Date"])) return notReady();
      const endDateMatches = records.flatMap((record, index) => normalizeSchoolName(record.School || record.rawSchool) === normalizeSchoolName(fields.School) && (normalize(record.Degree) === normalize(fields.Degree) || matchesDegreeLevel(record, fields.Degree)) && normalize(record["Area of Study"] || record.rawMajor || record.Major || record.Study) === normalize(fields["Area of Study"]) && resumeDateToYearMonth(record["End Date"] || record.End || record.To) === toYearMonth(fields["End Date"]) ? [index] : []);
      if (endDateMatches.length !== 1 || matched.some(entry => entry.index === endDateMatches[0])) return notReady();
      matched.push({
        index: endDateMatches[0],
        fields
      });
      continue;
    }
    if (row.degreeStudySchema === true) {
      if (row.qualificationSubjectSchema || row.undatedSchema || row.acquiredDateSchema || row.datedIdentity || Object.keys(fields).length !== 2 || !normalize(fields.Degree) || !normalize(fields["Area of Study"])) return notReady();
      const degreeStudyMatches = records.flatMap((record, index) => {
        const major = record.rawMajor || toText(record.rawDegree).split(",").slice(1).join(",");
        const degree = getOracleDegreeStudyDegree(record, row.degreeStudyOptions) || record.Degree;
        return normalize(record.rawSchool || record.School) && normalize(record.rawDegree) && normalize(degree) === normalize(fields.Degree) && normalize(major) === normalize(fields["Area of Study"]) ? [index] : [];
      });
      if (degreeStudyMatches.length !== 1 || matched.some(entry => entry.index === degreeStudyMatches[0])) return notReady();
      matched.push({
        index: degreeStudyMatches[0],
        fields
      });
      continue;
    }
    if (row.qualificationSubjectSchema === true) {
      if (row.undatedSchema || row.acquiredDateSchema || row.datedIdentity || Object.keys(fields).length !== 2 || !normalize(fields.Qualification) || !normalize(fields.Subject)) return notReady();
      const qualificationMatches = records.flatMap((record, index) => normalize(record.Qualification || record.rawDegree || record.Degree) === normalize(fields.Qualification) && normalize(record.Subject || record.rawMajor || record.Major || record.Study) === normalize(fields.Subject) ? [index] : []);
      if (qualificationMatches.length !== 1 || matched.some(entry => entry.index === qualificationMatches[0])) return notReady();
      matched.push({
        index: qualificationMatches[0],
        fields
      });
      continue;
    }
    const schoolNames = [fields.School, fields["School Name"]].map(normalize).filter(Boolean);
    const isSchoolOmitted = row.datedIdentity?.schoolOmitted === true;
    if (isSchoolOmitted ? schoolNames.length > 0 || row.undatedSchema || row.acquiredDateSchema : new Set(schoolNames).size !== 1) return notReady();
    const schoolName = schoolNames[0] || "";
    const matchIndexes = records.flatMap((record, index) => {
      const recordSchool = record.School || record["School or University"] || record.rawSchool;
      if (row.acquiredDateSchema === true) {
        if (row.undatedSchema || !toYearMonth(fields["Date Acquired"]) || Object.keys(fields).some(label => /date|year/i.test(label) && label !== "Date Acquired") || toText(record["Date Acquired"]) && resumeDateToYearMonth(record["Date Acquired"]) !== toYearMonth(fields["Date Acquired"])) return [];
        const rawDegreeTitle = normalize(toText(record.rawDegree).split(",")[0]);
        const expectedDegree = normalize(fields.Degree);
        const canUseRowCountry = !normalize(record.Country) && !!normalize(fields.Country) && normalize(record.rawSchool) === schoolName && !!schoolName && !!toText(record["Date Acquired"]) && resumeDateToYearMonth(record["Date Acquired"]) === toYearMonth(fields["Date Acquired"]) && normalize(record.Degree) === expectedDegree && !!rawDegreeTitle && (expectedDegree === rawDegreeTitle || expectedDegree.endsWith(` - ${rawDegreeTitle}`)) && normalize(record.rawMajor || toText(record.rawDegree).split(",").slice(1).join(",")) === normalize(fields.Major);
        const comparedFields = {
          School: recordSchool,
          Degree: record.Degree,
          Major: record.rawMajor || record.Major || record.Study,
          Country: canUseRowCountry ? fields.Country : record.Country,
          City: record.City
        };
        return Object.entries(comparedFields).some(([key, value]) => !normalize(value) || (key === "Degree" ? normalize(value) !== normalize(fields.Degree) && !matchesDegreeLevel(record, fields.Degree) : normalize(value) !== (key === "School" ? schoolName : normalize(fields[key])))) ? [] : [index];
      }
      if (row.undatedSchema === true) {
        if (Object.keys(fields).some(label => /date|year/i.test(label))) return [];
        if (matchesSchoolCatalogAliasRow(record, row)) return [index];
        const majorLabel = row.undatedIdentity?.majorLabel || "Major";
        const isCityOmitted = row.undatedIdentity?.cityOmitted === true;
        const isCountryOmitted = row.undatedIdentity?.countryOmitted === true;
        if (isCountryOmitted && (!isCityOmitted || fields.Country?.trim()) || isCityOmitted && fields.City?.trim() || fields.Major?.trim() && fields["Area of Study"]?.trim()) return [];
        const recordMajor = record.rawMajor || (majorLabel === "Area of Study" ? record[majorLabel] : undefined) || record.Major || record.Study;
        const rawDegreeParts = toText(record.rawDegree).split(",");
        const rawMajor = normalize(record.rawMajor || rawDegreeParts.slice(1).join(","));
        const degreeMatch = toText(fields.Degree).match(/^(Bachelor|Master)'s Degree \(\u00b1(16|18) years\)$/);
        const isMajorNotInList = row.majorNotInList === true && !row.undatedIdentity && Object.keys(fields).length === UNDATED_LABELS.length && UNDATED_LABELS.every(label => normalize(fields[label])) && fields.Major === "NOT IN LIST" && fields.Graduated === "Y" && !!degreeMatch && (degreeMatch[1] === "Master" ? degreeMatch[2] === "18" : degreeMatch[2] === "16") && RegExp(`^${degreeMatch[1]} of [a-z ]+$`, "i").test(rawDegreeParts[0].trim()) && !!rawMajor && rawMajor === normalize(record.Major) && normalize(record.rawSchool) === normalize(fields.School) && normalize(record.Degree) === normalize(fields.Degree) && ["graduated", "y"].includes(normalize(record.Graduated));
        const isEceAlias = !row.undatedIdentity && Object.keys(fields).length === UNDATED_LABELS.length && UNDATED_LABELS.every(label => normalize(fields[label])) && fields.Major === "Electronics and Communications Engineering (ECE)" && normalize(record.rawMajor || rawDegreeParts.slice(1).join(",")) === "electronics and communication engineering" && normalize(record.Major) === "electronics and communication engineering" && normalize(record.rawSchool) === normalize(fields.School) && normalize(record.Degree) === normalize(fields.Degree) && fields.Graduated === "Y" && ["graduated", "y"].includes(normalize(record.Graduated));
        const countryRegion = hasInstitutionLabels ? normalize(record["Country/Region"]) : "";
        if (countryRegion && normalize(record.Country) && countryRegion !== normalize(record.Country)) return [];
        const recordCountry = normalize(record.Country) || countryRegion;
        const recordCity = normalize(record.City);
        const isEducationLevelMatch = hasInstitutionLabels && !!normalize(record.rawDegree) && normalize(record.Degree) === normalize(record.rawDegree) && matchesDegreeLevel({
          ...record,
          Degree: record["Education Level"]
        }, fields.Degree);
        return normalize(recordSchool) && normalize(record.Degree) && normalize(recordMajor) && (isCountryOmitted || recordCountry) && (normalize(record.Degree) === normalize(fields.Degree) || matchesDegreeLevel(record, fields.Degree) || isEducationLevelMatch) && (isMajorNotInList || isEceAlias || normalize(recordMajor) === normalize(fields[majorLabel])) && (isCountryOmitted || recordCountry === normalize(fields.Country)) && (isCityOmitted || recordCity && recordCity === normalize(fields.City)) && (normalize(recordSchool) === schoolName || !isCityOmitted && normalize(`${toText(recordSchool)} ${toText(record.City)}`) === schoolName) ? [index] : [];
      }
      const startDate = toYearMonth(record["Start Date"] || record.Start || record.From);
      const endDate = toYearMonth(record["End Date"] || record.End || record.To);
      const awardingBody = normalize(fields["Awarding Body"]);
      if (isSchoolOmitted && awardingBody && awardingBody !== normalize(record["Awarding Body"] || recordSchool)) return [];
      const recordDegree = normalize(record.Degree);
      const rowDegree = normalize(fields.Degree);
      const rowMajor = normalize(fields.Major);
      const isUmdAlias = normalize(recordSchool) === "university of maryland" && normalize(record.rawSchool) === "university of maryland" && schoolName === "university of maryland (umd)" && !!rowMajor && normalize(record.Major || record.Study) === rowMajor && normalize(record.rawMajor || toText(record.rawDegree).split(",").slice(1).join(",")) === rowMajor && matchesDegreeLevel(record, fields.Degree);
      const isCombinedRecordDegree = !!rowDegree && !!rowMajor && recordDegree === normalize(record.rawDegree) && normalize(record.rawMajor || record.Major || record.Study) === rowMajor && recordDegree === `${rowDegree}, ${rowMajor}`;
      const isCombinedRowDegree = !!recordDegree && !!rowMajor && rowDegree === normalize(record.rawDegree) && normalize(record.rawMajor || record.Major || record.Study) === rowMajor && rowDegree === `${recordDegree}, ${rowMajor}`;
      return normalize(recordSchool) && normalize(record.Degree) && startDate && endDate && (isSchoolOmitted || normalizeSchoolName(recordSchool) === normalizeSchoolName(schoolName) || isUmdAlias) && (recordDegree === rowDegree || isCombinedRecordDegree || isCombinedRowDegree || matchesDegreeLevel(record, fields.Degree) || matchesMasterOfScience(record, fields.Degree)) && startDate === toYearMonth(fields["Start Date"]) && endDate === toYearMonth(fields["End Date"]) ? [index] : [];
    });
    if (matchIndexes.length !== 1 || matched.some(entry => entry.index === matchIndexes[0])) return notReady();
    matched.push({
      index: matchIndexes[0],
      fields: row.fields
    });
  }
  return {
    ready: true,
    matched
  };
}
